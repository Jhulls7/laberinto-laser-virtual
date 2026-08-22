# PROJECT STATUS — Laberinto Láser Virtual

Fecha de esta actualización: 2026-08-22

## Fase 1 — Inspección y arquitectura

Estado: completada.

- Se revisó `prompts-proyectos-camara.md` y su Addendum obligatorio.
- La carpeta exclusiva no existía; se creó `laberinto-laser-virtual` sin tocar `body-ninja`, `mlsa-community-influencer` ni `rppg_monitor`.
- Se verificaron Node.js, npm, Vite de referencia y `@mediapipe/tasks-vision` disponible en el workspace vecino.
- Decisión: Vite + TypeScript estricto sin framework UI; Canvas 2D para el laberinto; Worker para Pose Landmarker; Replay determinista para hardware ausente.

## Fase 2 — MVP funcional

Estado: completada.

Archivos principales creados:

- `src/app/AppController.ts`, `src/app/AppState.ts`
- `src/core/types.ts`, `src/core/config.ts`, `src/core/design-tokens.ts`
- `src/domain/BeamSystem.ts`, `src/domain/CollisionGeometry.ts`, `src/domain/LevelManager.ts`, `src/domain/CheckpointSystem.ts`, `src/domain/GameEngine.ts`
- `src/rendering/LabyrinthRenderer.ts`, `src/rendering/BeamRenderer.ts`, `src/rendering/WarningEffects.ts`
- `src/ui/AppShell.ts`, `src/ui/CalibrationOverlay.ts`
- `src/vision/PoseTracker.ts`, `src/vision/BodySegmentExtractor.ts`, `src/vision/ReplaySource.ts`
- `src/workers/vision.worker.ts`, `src/audio/AudioEngine.ts`

Incluye tres niveles, cinco/seis haces por nivel, vidas, tiempo, checkpoints, meta, pausa, reinicio, transición, resultados, calibración, error de permiso, estado degradado y panel de diagnóstico.

## Fase 3 — Visión y replay

Estado: integrada; validación con cámara real pendiente.

- Pose Landmarker usa `@mediapipe/tasks-vision` dentro de `vision.worker.ts`.
- `BodySegmentExtractor` construye segmentos de hombros, codos, muñecas, caderas, rodillas y tobillos.
- Confianza mínima, smoothing temporal, espejo, calibración de bounds y recuperación cuando reaparecen landmarks.
- Replay determinista habilitado sin pedir permisos.

## Fase 4 — Diseño, interacción, audio y accesibilidad

Estado: implementada.

- Estética cyberpunk, Canvas con retícula, glow, haces rojos, zonas seguras azules y salida verde/cian.
- Alertas de proximidad, freeze breve en impacto, partículas, transiciones y AudioContext opcional.
- Layout responsive, fullscreen-friendly, contraste alto, reduced motion y controles visibles.

## Fase 5 — Rendimiento, pruebas y documentación

Estado: completada para el MVP; prueba con cámara física queda como validación de dispositivo.

- `npm install`: completado; 106 paquetes auditados, 0 vulnerabilidades.
- `npm run lint`: correcto (`tsc --noEmit`).
- `npm test`: correcto; 4 archivos, 9 tests, 0 fallos.
- `npm run build`: correcto; Vite 7.3.6 genera `dist` y el bundle del Worker de visión.
- Prueba manual en `http://127.0.0.1:5174/` con Replay: onboarding, calibración, entrada, gameplay, impacto, HUD, pausa, resultados y panel diagnóstico verificados.
- Consola del navegador: sin errores ni warnings capturados.
- Métricas observadas en Replay: 22–29 FPS de fuente, confianza 98%, inferencia 0 ms, frames descartados 0. La fuente Replay no representa el coste real de MediaPipe.
- Se corrigió el estado del botón de calibración para habilitar la entrada después de capturar muestras.

## Verificación

Comandos previstos:

```bash
npm install
npm run lint
npm test
npm run build
```

Resultado: todos los comandos anteriores pasan en el entorno de desarrollo. La prueba con cámara real requiere aceptar el permiso en un dispositivo del usuario y no se ejecutó automáticamente.

## Pendientes inmediatos

- Probar Pose Landmarker en una cámara real con buena iluminación y registrar latencia observada del Worker.
- Ajustar posiciones de haces y checkpoints después de observar a usuarios reales; el Replay está pensado como fixture técnico, no como balance final.
- Si se necesita soporte offline total, alojar un modelo `.task` local y actualizar `POSE_MODEL_URL`.
