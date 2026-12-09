'use strict';

/* Validación ÚNICA del espacio de trabajo de SAGITARI.
 *
 * Un workspace es donde el agente CREA, ESCRIBE y EJECUTA: no puede ser una ruta relativa,
 * ni la raíz de una unidad, ni las carpetas del sistema, ni el directorio de datos de la app
 * (ahí viven las claves y las conversaciones). Antes esta comprobación estaba copiada
 * VERBATIM en `workspace:set` y `workspace:pick` (ipc-convs.js) y `shell:openPath`
 * (ipc-misc.js) asignaba el workspace sin comprobarla en absoluto. Una sola función aquí
 * evita que las tres se separen con el tiempo.
 *
 * Devuelve { ok: true, real } con la ruta ya resuelta (realpath si se puede), o
 * { ok: false, error } con el motivo que se le enseña al usuario. NO crea la carpeta: quien
 * la fije decide si toca crear o no.
 */

const fs = require('fs');
const path = require('path');
const RUTA_WIN_RX = /^(?:[a-z]:[\\/]|\\\\)/i;
const SISTEMA_LINUX = ['/etc', '/usr', '/bin', '/sbin', '/lib', '/lib64', '/boot', '/proc', '/sys', '/dev'];

function caminoReal(p, mod) {
  let actual = p;
  const cola = [];
  for (let i = 0; i < 64; i++) {
    try {
      const real = mod.normalize(fs.realpathSync.native ? fs.realpathSync.native(actual) : fs.realpathSync(actual));
      return cola.length ? mod.join(real, ...cola.slice().reverse()) : real;
    } catch {
      const padre = mod.dirname(actual);
      if (padre === actual) return null;
      cola.push(mod.basename(actual));
      actual = padre;
    }
  }
  return null;
}

function validarWorkspaceRuta(dir, configDir) {
  const p = String(dir || '').trim();
  const mod = RUTA_WIN_RX.test(p) ? path.win32 : path;
  if (!mod.isAbsolute(p)) return { ok: false, error: 'La ruta tiene que ser absoluta' };
  const sysRx = /^[a-z]:\\(windows|program files|program files \(x86\)|programdata)([\\/]|$)/;
  /* La MISMA comprobación sobre la ruta escrita y sobre la RESUELTA (realpath): antes
     `sysRx` solo miraba el texto, así que `C:\Windows.` (Windows ignora el punto final),
     `C:\PROGRA~1` (nombre 8.3) o un junction dentro del perfil que apunta a `C:\Windows`
     colaban y el espacio de trabajo quedaba en una carpeta del sistema. */
  const guardaSistema = (ruta) => {
    const low = String(ruta).toLowerCase();
    let esSistema = false;
    if (mod === path.win32) {
      if (/^[a-z]:[\\/]?$/i.test(low)) return 'La raíz de una unidad no puede ser el espacio de trabajo';
      esSistema = sysRx.test(low);
    } else {
      if (mod.parse(ruta).root === ruta) return 'La raíz del sistema no puede ser el espacio de trabajo';
      esSistema = SISTEMA_LINUX.some((root) => {
        const rel = mod.relative(root, ruta);
        return rel === '' || (rel !== '..' && !rel.startsWith('..' + mod.sep) && !mod.isAbsolute(rel));
      });
    }
    if (esSistema) return 'Las carpetas del sistema no pueden ser el espacio de trabajo';
    return null;
  };
  /* Windows acepta alias que NO son el nombre canónico: el punto/espacio final
     (`C:\Windows.`), el nombre corto 8.3 (`C:\PROGRA~1`) y los junctions. `realpathSync`
     a secas no los resuelve siempre (con `C:\PROGRA~1` devuelve lo mismo que le dieron),
     así que se quita el punto/espacio final de cada tramo y se prueba el realpath NATIVO,
     que sí expande el 8.3. La guarda mira el camino resuelto, no solo el texto escrito. */
  const canonico = (ruta) => {
    let out = String(ruta).replace(/[ .]+(?=[\\/]|$)/g, '');
    for (const rp of [fs.realpathSync.native, fs.realpathSync]) {
      if (typeof rp !== 'function') continue;
      try {
        out = rp(out);
        break;
      } catch {}
    }
    return out;
  };
  const norm = mod.normalize(p);
  const malNorm = guardaSistema(norm);
  if (malNorm) return { ok: false, error: malNorm };
  const realPath = caminoReal(norm, mod);
  if (!realPath) return { ok: false, error: 'No se pudo resolver la ruta de espacio de trabajo de forma segura' };
  const real = canonico(realPath);
  const malReal = guardaSistema(real);
  if (malReal) return { ok: false, error: malReal };
  const inDir = (f, d) => {
    const r = mod.relative(d, f);
    return r === '' || (r !== '..' && !r.startsWith('..' + mod.sep) && !mod.isAbsolute(r));
  };
  const fold = (v) => (mod === path.win32 ? String(v).toLowerCase() : String(v));
  if (configDir && inDir(fold(real), fold(mod.normalize(String(configDir)))))
    return { ok: false, error: 'El directorio de datos de la app no puede ser el espacio de trabajo' };
  return { ok: true, real };
}

module.exports = { validarWorkspaceRuta };
