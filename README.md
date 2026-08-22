# Laberinto Láser Virtual

Experiencia cyberpunk de evasión corporal para navegador. Una persona cruza tres cámaras evitando haces rojos virtuales, activa checkpoints y llega a una salida verde. Todos los obstáculos son líneas renderizadas en Canvas 2D: el proyecto nunca requiere ni utiliza láseres físicos.

## Demo local

La demo incluye dos fuentes:

- **Cámara local:** MediaPipe Pose Landmarker detecta el cuerpo completo dentro de un Web Worker. Los frames y landmarks se procesan en el navegador.
- **Replay determinista:** fixture de landmarks normalizados, útil para probar sin cámara, permisos o buena iluminación. Está marcado como Replay en la interfaz y no pretende simular una cámara real.

## Instalación

Requisitos: Node.js 20+ y npm.

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite. Para validar producción:

```bash
npm run lint
npm test
npm run build
npm run preview
```

## Cámara y privacidad

La aplicación solicita únicamente `getUserMedia({ video, audio: false })`. El audio del micrófono nunca se pide. Pose Landmarker corre localmente en el navegador; no se suben frames, landmarks ni telemetría. El modelo inicial se descarga desde el endpoint público de MediaPipe y se cachea en el navegador. Para un despliegue completamente offline, coloca un `.task` compatible en `public/models/` y cambia `POSE_MODEL_URL` en `src/workers/vision.worker.ts`.

Si el navegador bloquea la cámara, usa Replay para validar el producto completo. En una sesión real, revisa permisos del sitio, usa HTTPS o `localhost`, ilumina el cuerpo completo y deja aproximadamente 1.5–2 m de distancia.

## Cómo jugar

1. Elige Cámara local o Replay.
2. Mantén cabeza, manos, caderas, rodillas y tobillos dentro del encuadre.
3. Pulsa `Capturar mi posición` y mantén la postura durante la medición.
4. Pulsa `Iniciar incursión`.
5. Cruza los checkpoints en orden y llega a `EXIT`. Los haces rojos dañan una vida; las ventanas de seguridad aparecen atenuadas cuando están abiertas.
6. `Pausar`, `Recalibrar` y `Reiniciar nivel` funcionan sin recargar la página.

La tolerancia de colisión se puede ajustar desde `Ajustes de seguridad`. Una colisión solo se confirma después de dos muestras consecutivas o una penetración fuerte, y los segmentos de baja confianza quedan fuera del cálculo.

## Arquitectura

```text
src/
  app/          ciclo de vida y máquina de estados
  audio/        Web Audio API, volumen y feedback corto
  core/         tipos, configuración persistente y tokens visuales
  domain/       niveles, haces, checkpoints y geometría de colisión
  rendering/    Canvas 2D, glow, warning effects y feedback de impacto
  ui/            shell, HUD, diagnóstico y calibración
  utils/        matemáticas puras y smoothing temporal
  vision/       PoseTracker, replay y extracción de segmentos corporales
  workers/      integración MediaPipe Tasks Vision fuera del hilo UI
tests/           geometría, smoothing, checkpoints y estados
public/models/   punto de extensión para modelos locales offline
```

Consulta [`docs/architecture.md`](docs/architecture.md) para el flujo cámara → visión → dominio → presentación.

## Rendimiento

- La cámara se reduce a 640×360 (480×270 en modo performance) antes de inferencia.
- Solo se permite un frame pendiente por Worker; el resto se cuenta como descartado.
- El Canvas tiene su propio `requestAnimationFrame` y el render no depende de que Pose Landmarker produzca un resultado en cada frame.
- `TemporalPointSmoother`, confidence gating y un breve cooldown evitan penalizaciones por jitter.
- El botón `⌁` abre el panel de diagnóstico con FPS, latencia, confianza y frames procesados/descartados.
- `prefers-reduced-motion` y el ajuste Movimiento reducido limitan pulsaciones, partículas y animaciones.

## Limitaciones conocidas

- El modelo lite puede perder tobillos o muñecas con oclusiones, poca luz, ropa de bajo contraste o un cuerpo parcialmente fuera de cuadro.
- La experiencia está diseñada para una persona y vista frontal.
- El modelo remoto requiere red durante la primera carga salvo que se configure el modelo local descrito arriba.
- La cámara puede tardar en inicializar en equipos con GPU bloqueada; MediaPipe intenta GPU y luego CPU dentro del Worker.
- El replay es determinista y sirve como fixture, no como evidencia del rendimiento del tracker real.

## Roadmap

- Fixture de frames reales para una prueba reproducible de inferencia.
- Selector de modelo full/lite y descarga explícita offline.
- Editor visual de niveles y perfiles de dificultad.
- Métricas de sesión exportables solo bajo acción explícita del usuario.

## Seguridad

El nombre del producto es una metáfora visual. Los haces son gráficos, simulados y no emiten luz física peligrosa. La aplicación no controla hardware externo.
