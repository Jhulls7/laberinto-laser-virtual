# Modelos locales opcionales

La aplicación utiliza por defecto el modelo `pose_landmarker_lite.task` desde el endpoint público documentado en `README.md` para que el repositorio siga siendo ligero. El procesamiento de imágenes permanece en el navegador y no se envían frames a un servidor.

Para un despliegue totalmente offline, coloca aquí un modelo compatible y actualiza `POSE_MODEL_URL` en `src/workers/vision.worker.ts`.
