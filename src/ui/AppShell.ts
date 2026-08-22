import { applyDesignTokens } from '../core/design-tokens';
import type { AppPhase, AppSettings, BodyPose, GameSnapshot, VisionMetrics } from '../core/types';
import { formatTime } from '../utils/math';

export interface ShellCallbacks {
  onCamera: () => void;
  onReplay: () => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onCalibrate: () => void;
  onReset: () => void;
  onSettings: (settings: Partial<AppSettings>) => void;
  onDiagnostics: (enabled: boolean) => void;
}

export class AppShell {
  public readonly canvas: HTMLCanvasElement;
  public readonly video: HTMLVideoElement;
  public readonly modalRoot: HTMLElement;
  private readonly root: HTMLElement;
  private readonly phasePill: HTMLElement;
  private readonly cameraStatus: HTMLElement;
  private readonly trackingStatus: HTMLElement;
  private readonly trackingDot: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly diagnosticsPanel: HTMLElement;
  private readonly soundButton: HTMLButtonElement;
  private readonly debugButton: HTMLButtonElement;
  private callbacks: ShellCallbacks | null = null;
  private toastTimeout = 0;

  public constructor(root: HTMLElement, settings: AppSettings) {
    this.root = root;
    applyDesignTokens(document);
    root.innerHTML = `
      <div class="lab-shell" data-phase="loading">
        <header class="topbar">
          <div class="brand-lockup">
            <span class="brand-mark" aria-hidden="true">✦</span>
            <div>
              <div class="eyebrow">EXPERIENCIA CORPORAL · LOCAL ONLY</div>
              <h1>LABERINTO <span>//</span> LÁSER VIRTUAL</h1>
            </div>
          </div>
          <div class="topbar-actions">
            <span class="phase-pill" id="phase-pill">INICIALIZANDO</span>
            <button class="icon-button" id="sound-button" type="button" aria-label="Activar o silenciar audio">♫</button>
            <button class="icon-button" id="debug-button" type="button" aria-label="Mostrar diagnóstico">⌁</button>
          </div>
        </header>

        <main class="main-grid">
          <section class="stage-column" aria-label="Área de juego">
            <div class="stage-card">
              <div class="stage-heading">
                <div>
                  <div class="eyebrow">SECTOR 06 · LECTURA CORPORAL</div>
                  <h2 id="level-title">NEON ENTRY</h2>
                  <p id="level-subtitle">Calibra tu espacio para comenzar.</p>
                </div>
                <div class="stage-status"><span class="status-dot"></span><span id="tracking-status">ESPERANDO TRACKING</span></div>
              </div>
              <div class="canvas-frame">
                <canvas id="game-canvas" aria-label="Laberinto visual con haces virtuales"></canvas>
                <div class="canvas-hud-note" id="canvas-hud-note">Procesamiento local · ningún frame sale de este dispositivo.</div>
              </div>
              <div class="stage-footer">
                <div class="stage-tip"><span class="tip-icon">↯</span><span id="stage-message">Usa Replay para probar sin cámara.</span></div>
                <div class="stage-actions">
                  <button class="text-button" id="calibrate-button" type="button">Recalibrar</button>
                  <button class="pause-button" id="pause-button" type="button">Pausar</button>
                </div>
              </div>
            </div>
          </section>

          <aside class="side-column" aria-label="Controles y feedback">
            <section class="panel camera-panel">
              <div class="panel-heading"><div><div class="eyebrow">FEED DE CÁMARA</div><h3>Ventana de calibración</h3></div><span class="privacy-chip">LOCAL</span></div>
              <div class="video-frame">
                <video id="pose-video" autoplay muted playsinline></video>
                <div class="camera-guide" aria-hidden="true"><span></span></div>
                <div class="video-empty" id="video-empty"><span class="video-icon">◎</span><span>La cámara aparece aquí como feedback opcional.</span></div>
              </div>
              <div class="camera-footer"><span id="camera-status">Sin fuente activa</span><span class="camera-resolution">640 × 360 · sin audio</span></div>
            </section>

            <section class="panel telemetry-panel">
              <div class="panel-heading"><div><div class="eyebrow">MISSION HUD</div><h3>Estado de incursión</h3></div><span class="level-chip" id="level-chip">LV 01</span></div>
              <div class="hud-grid">
                <div class="hud-cell"><span>TIEMPO</span><strong id="hud-time">01:15</strong></div>
                <div class="hud-cell"><span>VIDAS</span><strong id="hud-lives">●●●</strong></div>
                <div class="hud-cell"><span>SCORE</span><strong id="hud-score">00000</strong></div>
                <div class="hud-cell"><span>CHECKPOINT</span><strong id="hud-checkpoint">0/3</strong></div>
              </div>
              <div class="proximity-meter"><div class="meter-label"><span>PROXIMIDAD</span><strong id="hud-proximity-label">ESTABLE</strong></div><div class="meter-track"><span id="hud-proximity-bar"></span></div></div>
            </section>

            <section class="panel settings-panel">
              <details id="settings-details">
                <summary><span><span class="eyebrow">SETTINGS</span><strong>Ajustes de seguridad</strong></span><span class="summary-chevron">⌄</span></summary>
                <div class="settings-body">
                  <label class="setting-row"><span>Tolerancia <output id="sensitivity-output">1.2%</output></span><input id="sensitivity-input" type="range" min="0.004" max="0.035" step="0.001" /></label>
                  <label class="setting-row"><span>Volumen <output id="volume-output">42%</output></span><input id="volume-input" type="range" min="0" max="1" step="0.01" /></label>
                  <label class="check-row"><span>Espejo para cámara</span><input id="mirror-input" type="checkbox" /></label>
                  <label class="check-row"><span>Movimiento reducido</span><input id="motion-input" type="checkbox" /></label>
                </div>
              </details>
            </section>

            <div class="security-note"><span class="security-icon">◈</span><div><strong>Diseño seguro</strong><p>Los obstáculos son líneas renderizadas. Esta experiencia nunca requiere láseres físicos.</p></div></div>
          </aside>
        </main>

        <section class="diagnostics-panel" id="diagnostics-panel" hidden>
          <div><span class="eyebrow">DIAGNOSTICS</span><strong>Pipeline de visión</strong></div>
          <div class="diagnostics-grid"><span>Fuente <b id="diag-source">IDLE</b></span><span>FPS <b id="diag-fps">0</b></span><span>Inferencia <b id="diag-inference">0 ms</b></span><span>Confianza <b id="diag-confidence">0%</b></span><span>Procesados <b id="diag-processed">0</b></span><span>Descartados <b id="diag-skipped">0</b></span></div>
        </section>

        <div class="modal-root" id="modal-root"></div>
        <div class="toast" id="toast" role="status" aria-live="polite"></div>
      </div>
    `;
    this.canvas = this.must<HTMLCanvasElement>('game-canvas');
    this.video = this.must<HTMLVideoElement>('pose-video');
    this.modalRoot = this.must<HTMLElement>('modal-root');
    this.phasePill = this.must<HTMLElement>('phase-pill');
    this.cameraStatus = this.must<HTMLElement>('camera-status');
    this.trackingStatus = this.must<HTMLElement>('tracking-status');
    this.trackingDot = this.must<HTMLElement>('tracking-status').previousElementSibling as HTMLElement;
    this.toast = this.must<HTMLElement>('toast');
    this.diagnosticsPanel = this.must<HTMLElement>('diagnostics-panel');
    this.soundButton = this.must<HTMLButtonElement>('sound-button');
    this.debugButton = this.must<HTMLButtonElement>('debug-button');
    this.setSettings(settings);
  }

  public bind(callbacks: ShellCallbacks): void {
    this.callbacks = callbacks;
    this.must<HTMLButtonElement>('pause-button').addEventListener('click', () => callbacks.onPause());
    this.must<HTMLButtonElement>('calibrate-button').addEventListener('click', () => callbacks.onCalibrate());
    this.soundButton.addEventListener('click', () => this.toggleSoundButton());
    this.debugButton.addEventListener('click', () => {
      const enabled = this.diagnosticsPanel.hidden;
      this.diagnosticsPanel.hidden = !enabled;
      this.debugButton.classList.toggle('active', enabled);
      callbacks.onDiagnostics(enabled);
    });
    this.must<HTMLInputElement>('sensitivity-input').addEventListener('input', (event) => {
      const value = Number((event.target as HTMLInputElement).value);
      this.must<HTMLOutputElement>('sensitivity-output').value = `${(value * 100).toFixed(1)}%`;
      callbacks.onSettings({ sensitivity: value });
    });
    this.must<HTMLInputElement>('volume-input').addEventListener('input', (event) => {
      const value = Number((event.target as HTMLInputElement).value);
      this.must<HTMLOutputElement>('volume-output').value = `${Math.round(value * 100)}%`;
      callbacks.onSettings({ volume: value });
    });
    this.must<HTMLInputElement>('mirror-input').addEventListener('change', (event) => callbacks.onSettings({ mirror: (event.target as HTMLInputElement).checked }));
    this.must<HTMLInputElement>('motion-input').addEventListener('change', (event) => callbacks.onSettings({ reducedMotion: (event.target as HTMLInputElement).checked }));
    this.modalRoot.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      const actionElement = target.closest<HTMLElement>('[data-action]');
      const action = actionElement?.dataset.action;
      if (!action) return;
      if (action === 'camera') callbacks.onCamera();
      if (action === 'replay') callbacks.onReplay();
      if (action === 'start') callbacks.onStart();
      if (action === 'resume') callbacks.onResume();
      if (action === 'restart') callbacks.onRestart();
      if (action === 'calibrate') callbacks.onCalibrate();
      if (action === 'reset') callbacks.onReset();
    });
  }

  public setPhase(phase: AppPhase): void {
    const shell = this.root.querySelector<HTMLElement>('.lab-shell');
    shell?.setAttribute('data-phase', phase);
    const labels: Record<AppPhase, string> = {
      loading: 'CARGANDO',
      permission: 'ESPERANDO ACCESO',
      calibration: 'CALIBRACIÓN',
      ready: 'LISTO',
      active: 'EN CURSO',
      paused: 'PAUSA',
      degradedTracking: 'TRACKING DEGRADADO',
      error: 'ERROR',
      results: 'RESULTADOS',
    };
    this.phasePill.textContent = labels[phase];
  }

  public setCameraStatus(message: string, active = false): void {
    this.cameraStatus.textContent = message;
    this.cameraStatus.classList.toggle('is-active', active);
    this.must<HTMLElement>('video-empty').hidden = active;
  }

  public setTracking(pose: BodyPose | null): void {
    const status = pose?.status ?? 'lost';
    const label = status === 'tracking' ? 'TRACKING OK' : status === 'degraded' ? 'BAJA CONFIANZA' : 'SIN TRACKING';
    this.trackingStatus.textContent = label;
    this.trackingStatus.dataset.state = status;
    this.trackingDot.dataset.state = status;
  }

  public setHud(snapshot: GameSnapshot, metrics: VisionMetrics): void {
    this.must<HTMLElement>('level-title').textContent = snapshot.levelName;
    this.must<HTMLElement>('level-subtitle').textContent = snapshot.levelSubtitle;
    this.must<HTMLElement>('level-chip').textContent = `LV ${snapshot.levelNumber.toString().padStart(2, '0')}`;
    this.must<HTMLElement>('hud-time').textContent = formatTime(Math.max(0, snapshot.timeLimit - snapshot.elapsed));
    this.must<HTMLElement>('hud-lives').textContent = `${'●'.repeat(snapshot.lives)}${'○'.repeat(Math.max(0, snapshot.maxLives - snapshot.lives))}`;
    this.must<HTMLElement>('hud-score').textContent = snapshot.score.toString().padStart(5, '0');
    this.must<HTMLElement>('hud-checkpoint').textContent = `${snapshot.checkpoints.reached}/${snapshot.checkpoints.total}`;
    const proximity = Math.round(snapshot.proximity * 100);
    this.must<HTMLElement>('hud-proximity-bar').style.width = `${proximity}%`;
    this.must<HTMLElement>('hud-proximity-bar').dataset.state = proximity > 72 ? 'critical' : proximity > 44 ? 'warning' : 'safe';
    this.must<HTMLElement>('hud-proximity-label').textContent = proximity > 72 ? 'CRÍTICA' : proximity > 44 ? 'ALERTA' : 'ESTABLE';
    this.must<HTMLElement>('stage-message').textContent = snapshot.message;
    this.must<HTMLElement>('diag-source').textContent = metrics.source.toUpperCase();
    this.must<HTMLElement>('diag-fps').textContent = metrics.fps.toFixed(0);
    this.must<HTMLElement>('diag-inference').textContent = `${metrics.inferenceMs.toFixed(0)} ms`;
    this.must<HTMLElement>('diag-confidence').textContent = `${Math.round(metrics.confidence * 100)}%`;
    this.must<HTMLElement>('diag-processed').textContent = metrics.processedFrames.toString();
    this.must<HTMLElement>('diag-skipped').textContent = metrics.skippedFrames.toString();
  }

  public setSettings(settings: AppSettings): void {
    const sensitivity = this.must<HTMLInputElement>('sensitivity-input');
    sensitivity.value = settings.sensitivity.toString();
    this.must<HTMLOutputElement>('sensitivity-output').value = `${(settings.sensitivity * 100).toFixed(1)}%`;
    const volume = this.must<HTMLInputElement>('volume-input');
    volume.value = settings.volume.toString();
    this.must<HTMLOutputElement>('volume-output').value = `${Math.round(settings.volume * 100)}%`;
    this.must<HTMLInputElement>('mirror-input').checked = settings.mirror;
    this.must<HTMLInputElement>('motion-input').checked = settings.reducedMotion;
  }

  public showWelcome(): void {
    this.showModal(`
      <div class="modal-kicker">PROTOCOLO DE ENTRADA · 06</div>
      <h2>¿Listo para cruzar?</h2>
      <p>Colócate de cuerpo completo a 1.5–2 m de la cámara. Lee la ruta, evita los haces rojos y alcanza los checkpoints en orden.</p>
      <div class="modal-actions"><button class="primary-button" data-action="camera">Usar cámara local <span>↗</span></button><button class="secondary-button" data-action="replay">Probar Replay determinista</button></div>
      <p class="modal-footnote">La cámara se procesa en este dispositivo. No se envían imágenes a ningún servidor.</p>
    `);
  }

  public showReady(): void {
    this.showModal(`
      <div class="modal-kicker">ÁREA CALIBRADA · SISTEMA VERDE</div>
      <h2>Entrada confirmada</h2>
      <p>Usa todo el cuerpo para atravesar la sala. Si el tracking baja, el cronómetro se detiene y podrás recuperar la posición.</p>
      <div class="modal-actions"><button class="primary-button" data-action="start">Iniciar incursión <span>↗</span></button><button class="secondary-button" data-action="calibrate">Recalibrar área</button></div>
    `);
  }

  public showPaused(): void {
    this.showModal(`
      <div class="modal-kicker">CANAL CONGELADO</div>
      <h2>Sesión en pausa</h2>
      <p>El laberinto conserva tus vidas, checkpoints y puntuación. Retoma cuando estés listo.</p>
      <div class="modal-actions"><button class="primary-button" data-action="resume">Continuar <span>↗</span></button><button class="secondary-button" data-action="restart">Reiniciar nivel</button></div>
    `);
  }

  public showResults(snapshot: GameSnapshot): void {
    const completed = snapshot.levelNumber >= 3 && snapshot.goalReached;
    this.showModal(`
      <div class="modal-kicker">${completed ? 'SALIDA AUTORIZADA' : 'SESIÓN FINALIZADA'}</div>
      <h2>${completed ? 'Laberinto despejado' : 'La sala te retuvo'}</h2>
      <p>${completed ? 'Tres cámaras. Cero láseres físicos. Tu ruta quedó registrada solo en este dispositivo.' : 'Ajusta la tolerancia o toma distancia de la cámara y vuelve a intentarlo.'}</p>
      <div class="result-stats"><div><span>SCORE</span><strong>${snapshot.score.toString().padStart(5, '0')}</strong></div><div><span>IMPACTOS</span><strong>${snapshot.collisions}</strong></div><div><span>NIVEL</span><strong>${snapshot.levelNumber}/3</strong></div></div>
      <div class="modal-actions"><button class="primary-button" data-action="restart">Volver a entrar <span>↗</span></button><button class="secondary-button" data-action="calibrate">Recalibrar</button></div>
    `);
  }

  public showError(message: string): void {
    this.showModal(`
      <div class="modal-kicker">CANAL NO DISPONIBLE</div>
      <h2>No se pudo iniciar la cámara</h2>
      <p>${message}</p>
      <div class="modal-actions"><button class="primary-button" data-action="replay">Entrar en Replay <span>↗</span></button><button class="secondary-button" data-action="camera">Reintentar cámara</button></div>
      <p class="modal-footnote">Puedes validar toda la lógica sin permisos usando los landmarks grabados del modo Replay.</p>
    `);
  }

  public clearModal(): void {
    this.modalRoot.innerHTML = '';
    this.modalRoot.classList.remove('is-visible');
  }

  public toastMessage(message: string, tone: 'info' | 'warning' | 'success' = 'info'): void {
    window.clearTimeout(this.toastTimeout);
    this.toast.textContent = message;
    this.toast.dataset.tone = tone;
    this.toast.classList.add('is-visible');
    this.toastTimeout = window.setTimeout(() => this.toast.classList.remove('is-visible'), 2600);
  }

  public toggleCamera(active: boolean): void {
    this.video.classList.toggle('is-visible', active);
    this.must<HTMLElement>('video-empty').hidden = active;
  }

  private showModal(markup: string): void {
    this.modalRoot.innerHTML = `<div class="modal-backdrop"><div class="modal-card">${markup}</div></div>`;
    this.modalRoot.classList.add('is-visible');
  }

  private toggleSoundButton(): void {
    const muted = this.soundButton.classList.toggle('is-muted');
    this.soundButton.textContent = muted ? '·' : '♫';
    this.callbacks?.onSettings({ volume: muted ? 0 : Number(this.must<HTMLInputElement>('volume-input').value) || 0.42 });
  }

  private must<T extends HTMLElement>(id: string): T {
    const element = this.root.querySelector<T>(`#${id}`);
    if (!element) throw new Error(`Elemento UI faltante: ${id}`);
    return element;
  }
}
