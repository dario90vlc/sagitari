'use strict';

/* Raíz de datos de SAGITARI — ÚNICA fuente para los módulos del agente.
 *
 * Cada módulo calculaba su ruta por su cuenta con «SagitariAI» escrito a mano, así
 * que los arranques de prueba (--smoke/--hidden/--test) aislaban la configuración
 * pero seguían escribiendo en los skills, logs, memoria, hábitos, checkpoints y
 * salud de modelos REALES del usuario. Con un único sitio no se puede olvidar
 * ninguno: main.js fija SAGITARI_DATA_DIR antes de cargar estos módulos.
 */

const path = require('path');
const os = require('os');

function dataDir() {
  if (process.env.SAGITARI_DATA_DIR) return process.env.SAGITARI_DATA_DIR;
  if (process.env.APPDATA) return path.join(process.env.APPDATA, 'SagitariAI');
  if (process.platform === 'linux') {
    const configHome = process.env.XDG_CONFIG_HOME;
    const base = configHome && path.isAbsolute(configHome) ? configHome : path.join(os.homedir(), '.config');
    return path.join(base, 'SagitariAI');
  }
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'SagitariAI');
  return path.join(os.homedir(), 'SagitariAI');
}

module.exports = { dataDir };
