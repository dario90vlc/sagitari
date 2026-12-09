# Adaptación Linux local

**Estado:** AppImage generado y arrancado en este equipo Linux; comprobaciones automatizadas y una prueba integrada de Chromium completadas. Adaptación local/experimental; no equivale a soporte general ni a una release pública.

**Equipo observado:** Linux, sesión Wayland; Node 26.x; Chrome instalado en `PATH`. La captura de pantalla del escritorio fue denegada por el portal gráfico, por lo que se verificó la ventana mediante el árbol de accesibilidad y su título/tamaño, sin inspección visual de píxeles.

**Límites actuales:** no se publicó ni se instaló en el sistema. Las actualizaciones automáticas Linux, recuperación de Chromium huérfano, integración de bandeja, `safeStorage`/keyring, diálogos/portales, `.deb` y comportamiento detallado del marco/transparencia no están verificados. Las funciones de ventanas globales y multimedia no implementadas deben informar que no son compatibles. No afirmar soporte de otras distribuciones, sesiones, navegadores ni equipos.

## Registro de cambios por archivo

| Archivo | Adaptación | Verificación/estado |
|---|---|---|
| `agent/datadir.js` | Resolver XDG en Linux y conservar `SAGITARI_DATA_DIR`/`APPDATA`. | Test XDG; smoke informa el directorio configurado. |
| `agent/executors.js` | Rutas nativas y sensibles a mayúsculas en Linux; resolver enlaces simbólicos; impedir escrituras en datos privados y raíces del sistema; errores claros para control global de ventanas y multimedia no implementados. | Suite principal, incluidas pruebas de confinamiento y symlink, aprobada. |
| `agent/browser.js` | Encontrar Chrome/Chromium/Edge por `PATH`; comparación de rutas nativa; lanzar Chromium en grupo aislado y cerrar solo ese grupo. | Prueba integrada con Chrome: lanzamiento CDP por pipe, navegación HTTP local, listado de pestaña y cierre. Recuperación de huérfanos Linux no implementada. |
| `agent/diagnosticos.js` | Interpretar rutas según estilo Windows o POSIX y verificar contención con rutas nativas. | Suite principal aprobada. |
| `agent/guardrails.js` | Normalizar mayúsculas solo para Windows y usar contención por segmento de ruta en Linux. | Suite de renderer aprobada. |
| `agent/mcp-transport.js` | Ejecutar gestores MCP directamente en Linux/macOS; reservar `cmd.exe` para Windows. | Lint y suite principal aprobados; no se probó un servidor MCP real. |
| `main/bandeja.js` | Icono PNG en Linux; creación best-effort dependiente del escritorio. | No verificada en esta sesión Wayland. |
| `main/ventana.js` | Icono PNG para la ventana Linux. | Ventana visible de 1560×920 y documento accesible observados en modo desarrollo y AppImage. Sin revisión visual del marco/transparencia por bloqueo de captura del portal. |
| `main/workspace-ruta.js` | Validar rutas Linux con `path` nativo, resolver ancestros/symlinks y bloquear raíz/directorios del sistema. | Suite de hardening aprobada. |
| `main/updater.js` | Separar modo Linux de instaladores NSIS; sin artefacto Windows para Linux. | Suite principal aprobada; flujo UI de actualización no comprobado manualmente. |
| `main/ipc-update.js` | Informar que la actualización automática Linux no está disponible. | Cambio implementado; texto no comprobado visualmente en UI. |
| `package.json` | Metadatos Linux, icono PNG, AppImage predeterminado y destino `.deb` opcional. | AppImage construido; `.deb` no construido. |
| `scripts/dist.js` | Selección de objetivos Linux y omisión de verificadores `latest.yml` exclusivos de Windows. | Build AppImage completado. |
| `README.md`, `README.es.md` | Explicar que Linux sigue siendo experimental y que el release publicado continúa siendo Windows. | Documentación actualizada. |
| `test/30-sistema.js` | Hacer explícita la plataforma en expectativas del actualizador. | Incluido en `npm test`. |
| `test/40-agente.js` | Ajustar ruta de diagnóstico a POSIX y probar escritura Linux/symlink. | Incluido en `npm test`. |
| `test/43-sistema-hardening.js` | Probar que la ruta de workspace no permite raíz/sistema ni symlink hacia `/etc`. | Incluido en `npm test`. |
| `test/46-publicacion.js` | Comprobar objetivos por plataforma. | Incluido en `npm test`. |
| `test/renderer/datadir.test.js` | Cubrir `XDG_CONFIG_HOME`. | 4 pruebas aprobadas. |
| `test/renderer/guardrails.test.js` | Restringir a Windows el caso de unidad de disco no disponible. | Suite renderer aprobada. |

## Comprobaciones ejecutadas

- `npm ci --no-audit --no-fund`: completado (431 dependencias); npm avisó de paquetes antiguos/depreciados y omitió el script de instalación Windows-only `electron-winstaller`.
- `npm test`: aprobado, 527 pruebas.
- `npm run test:renderer`: aprobado, 848 pruebas.
- `npm run lint`: aprobado.
- `npm run format:check`: no aprobado; el repositorio reporta 35 archivos sin formato Prettier, incluidos algunos editados. No se formateó todo el repo para evitar cambios ajenos al port.
- `npm run smoke`: aprobado; ventana detectada y directorio de prueba bajo `.perfil-pruebas`.
- Chrome desde `PATH`: navegación a un servidor HTTP local, control CDP por pipe, lectura de pestaña y cierre del grupo aislado aprobados.
- `npm run dist:appimage`: aprobado; generado `dist/SAGITARI-5.3.0.AppImage` (aprox. 121 MB).
- AppImage `--smoke`: aprobado con `XDG_CONFIG_HOME` temporal.
- AppImage en modo visible: proceso activo y ventana `SAGITARI` de 1560×920 observados; cierre enviado con SIGTERM. El árbol de accesibilidad publica un documento web, pero no permite afirmar una inspección visual del contenido.
- `git diff --check`: aprobado al cerrar el registro.

## Artefactos locales y trazabilidad

Los cambios están sin commit, en la rama existente; no se hizo push ni publicación. Se crearon `node_modules/`, `dist/SAGITARI-5.3.0.AppImage`, `.perfil-pruebas/` y directorios temporales `/tmp/sagitari-*` para instalación, smoke y pruebas de Chromium. Se conservan para que puedan revisarse; no se borraron.

La adaptación queda **probada en este equipo para el arranque AppImage y los flujos anotados**, no certificada como soporte Linux general. La validación visual y las capacidades listadas como no verificadas siguen pendientes.
