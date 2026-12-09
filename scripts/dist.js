#!/usr/bin/env node
'use strict';

/* ============================================================================
   dist.js — construye la release LOCAL con los mismos pasos que el CI.

   Por qué existe: `npm run dist` era `electron-builder --win nsis portable` a
   secas. El CI, además, COMPLETA `latest.yml` con todos los binarios
   (scripts/latest-yml.js) y lo VERIFICA antes de publicar. Resultado: un build
   local dejaba un `latest.yml` que solo firmaba el Setup — exactamente el estado
   que en la 3.2.1 dejó al portable sin poder actualizarse nunca («no se pudo
   verificar la descarga»)— y era imposible reproducir ese fallo en local porque
   aquí no se daba el paso. Ahora los dos caminos son el mismo.

   Uso:
     npm run dist                    → Windows: Setup + portable; Linux: AppImage
     npm run dist:installer          → solo el Setup (Windows)
     npm run dist:portable           → solo el portable (Windows)
     npm run dist:appimage           → solo AppImage (Linux)
     npm run dist:deb                → solo .deb (Linux)
     npm run dist -- --publish never → los argumentos ajenos van a electron-builder
   ============================================================================ */

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DIST = path.join(RAIZ, 'dist');
const VERSION = String(require(path.join(RAIZ, 'package.json')).version);
const CLI_BUILDER = path.join(RAIZ, 'node_modules', 'electron-builder', 'out', 'cli', 'cli.js');

function salir(mensaje) {
  console.error('\nDIST::' + mensaje);
  process.exit(1);
}

function correr(etiqueta, args) {
  console.log('\n=== ' + etiqueta + ' ===');
  const r = spawnSync(process.execPath, args, { cwd: RAIZ, stdio: 'inherit', env: process.env });
  if (r.error) salir(etiqueta + ': ' + r.error.message);
  if (r.status !== 0) salir(etiqueta + ': terminó con código ' + r.status);
}

/**
 * Qué objetivos de electron-builder se construyen y qué argumentos son ajenos.
 * `--installer` / `--portable` son nuestras; el resto (`--publish never`, que usa
 * el CI) se reenvía tal cual, sin colarse en los objetivos.
 */
function objetivos(args, platform = process.platform) {
  const lista = Array.isArray(args) ? args : [];
  if (platform === 'linux') {
    if (lista.includes('--installer') || lista.includes('--portable')) {
      return { targets: [], extra: [], error: 'NSIS y portable son destinos de Windows; en Linux usa --appimage o --deb.' };
    }
    const appimage = lista.includes('--appimage');
    const deb = lista.includes('--deb');
    const targets = appimage || deb ? [...(appimage ? ['AppImage'] : []), ...(deb ? ['deb'] : [])] : ['AppImage'];
    const extra = lista.filter((a) => !['--appimage', '--deb'].includes(a));
    return { targets, extra };
  }
  const soloInstaller = lista.includes('--installer');
  const soloPortable = lista.includes('--portable');
  const targets = soloInstaller ? ['nsis'] : soloPortable ? ['portable'] : ['nsis', 'portable'];
  const extra = lista.filter((a) => a !== '--installer' && a !== '--portable');
  return { targets, extra };
}

/**
 * Saca de `dist/` los binarios de OTRA versión.
 * `scripts/latest-yml.js` recorre todos los `SAGITARI-*.exe` de la carpeta y los
 * firma en el yml: dejar la 5.1.1 al lado de la 5.2.0 publicaría un manifiesto con
 * dos versiones y la app podría descargar la que no toca. Los de la MISMA versión
 * se quedan: electron-builder los sobrescribe y, si el build falla, no se pierde
 * la última pasada buena.
 * @returns {string[]} ficheros descartados
 */
function limpiarViejos(dir, version) {
  if (!fs.existsSync(dir)) return [];
  const fuera = fs.readdirSync(dir).filter((f) => {
    const m = f.match(/^SAGITARI-.*-(\d+\.\d+\.\d+)\.exe(\.blockmap)?$/i);
    return !!m && m[1] !== version;
  });
  for (const f of fuera) fs.rmSync(path.join(dir, f), { force: true });
  return fuera;
}

function resumen() {
  const artifacts = fs
    .readdirSync(DIST)
    .filter((f) => (process.platform === 'linux' ? /^SAGITARI.*\.(AppImage|deb)$/i.test(f) : /^SAGITARI-.*\.exe$/i.test(f)))
    .sort();
  console.log('\n=== artefactos generados localmente ===');
  for (const f of artifacts) {
    const mb = (fs.statSync(path.join(DIST, f)).size / (1024 * 1024)).toFixed(1);
    console.log('  ' + f.padEnd(34) + mb + ' MB');
  }
  if (process.platform === 'win32') console.log('\nPublicar: `npm run release` — crea el tag v' + VERSION + ' y el CI compila, instala y publica.');
}

function main() {
  if (!fs.existsSync(CLI_BUILDER)) salir('falta electron-builder en node_modules: ejecuta `npm ci` antes de construir');
  if (!['win32', 'linux'].includes(process.platform)) salir('este script solo prepara paquetes Windows y Linux.');
  const { targets, extra, error } = objetivos(process.argv.slice(2));
  if (error) salir(error);
  if (process.platform === 'linux' && (process.argv.includes('--installer') || process.argv.includes('--portable'))) salir('NSIS y portable son destinos de Windows; en Linux usa --appimage o --deb.');
  console.log('SAGITARI ' + VERSION + ' → ' + targets.join(' + '));
  if (process.platform === 'win32') {
    for (const f of limpiarViejos(DIST, VERSION)) console.log('  fuera de dist/ (de otra versión): ' + f);
  }

  const targetFlag = process.platform === 'linux' ? '--linux' : '--win';
  correr('electron-builder', [CLI_BUILDER, targetFlag, ...targets, ...extra]);
  if (process.platform === 'linux') {
    resumen();
    console.log('\nConstrucción local Linux: las actualizaciones automáticas no están habilitadas.');
    return;
  }
  // El yml: primero se completa con TODOS los binarios, después se comprueba que
  // la firma publicada es la del binario. Mismo lector que la app (main/updater.js).
  correr('latest.yml (completar)', [path.join(__dirname, 'latest-yml.js'), 'dist']);
  correr('latest.yml (verificar)', [path.join(__dirname, 'latest-yml.js'), 'dist', '--check']);
  resumen();
}

if (require.main === module) main();

module.exports = { objetivos, limpiarViejos, VERSION };
