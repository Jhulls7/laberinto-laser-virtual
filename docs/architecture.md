# Arquitectura

```text
camera / replay fixture
        │
        ▼
PoseTracker ── Worker: MediaPipe Pose Landmarker
        │ raw landmarks
        ▼
BodySegmentExtractor ── confidence gate + smoothing + calibration
        │ BodyPose
        ▼
GameEngine ── BeamSystem + CollisionGeometry + CheckpointSystem
        │ GameSnapshot + events
        ├──────────────► AppShell / CalibrationOverlay / HUD
        ├──────────────► LabyrinthRenderer / BeamRenderer / WarningEffects
        └──────────────► AudioEngine
```

La frecuencia de inferencia de cámara está limitada a aproximadamente 30 FPS y el Worker descarta un frame nuevo mientras uno anterior está en proceso. El renderer mantiene su propio `requestAnimationFrame`, de modo que la capa visual puede continuar interpolando y animando aunque la inferencia tarde más.

El estado de aplicación se mantiene en `AppStateMachine`; la lógica de juego no escribe directamente en el DOM. Los valores ruidosos de Pose Landmarker pasan por confianza mínima, `TemporalPointSmoother` y `BodySegmentExtractor` antes de entrar al dominio.
