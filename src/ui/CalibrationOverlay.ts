import type { BodyPose, CalibrationProfile, TrackingSource } from '../core/types';
import { calibrationFromSamples } from '../vision/BodySegmentExtractor';

export interface CalibrationCallbacks {
  onComplete: (profile: CalibrationProfile) => void;
  onCancel: () => void;
}

export class CalibrationOverlay {
  private readonly root: HTMLElement;
  private readonly callbacks: CalibrationCallbacks;
  private samples: BodyPose[] = [];
  private startedAt = 0;
  private active = false;
  private source: TrackingSource = 'replay';
  private mirror = true;
  private title: HTMLElement | null = null;
  private detail: HTMLElement | null = null;
  private progress: HTMLElement | null = null;
  private status: HTMLElement | null = null;
  private startButton: HTMLButtonElement | null = null;
  private cancelButton: HTMLButtonElement | null = null;
  private readonly startClick = (): void => {
    if (this.active || this.startButton?.disabled) return;
    this.begin();
  };

  public constructor(root: HTMLElement, callbacks: CalibrationCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
  }

  public show(source: TrackingSource, mirror: boolean): void {
    this.source = source;
    this.mirror = mirror;
    this.samples = [];
    this.active = false;
    this.root.innerHTML = `
      <div class="modal-backdrop calibration-backdrop">
        <div class="calibration-card">
          <div class="modal-kicker">FASE 01 · MAPEO DEL ÁREA</div>
          <h2 id="calibration-title">Encuentra tu zona de juego</h2>
          <p id="calibration-detail">Ponte de pie con el cuerpo completo visible. Deja espacio alrededor de brazos y tobillos.</p>
          <div class="calibration-steps"><span class="is-current">01 · POSICIÓN</span><span>02 · CAPTURA</span><span>03 · CONFIRMACIÓN</span></div>
          <div class="calibration-preview"><div class="calibration-silhouette"><span></span><i></i><b></b></div><div class="corner corner-tl"></div><div class="corner corner-tr"></div><div class="corner corner-bl"></div><div class="corner corner-br"></div></div>
          <div class="calibration-progress"><span id="calibration-progress-bar"></span></div>
          <div class="calibration-status" id="calibration-status">${source === 'replay' ? 'Replay listo · no se solicitará cámara' : 'Esperando señal corporal…'}</div>
          <div class="modal-actions"><button class="primary-button" id="calibration-start" type="button">${source === 'replay' ? 'Calibrar Replay' : 'Capturar mi posición'} <span>↗</span></button><button class="secondary-button" id="calibration-cancel" type="button">Cancelar</button></div>
          <p class="modal-footnote">La calibración solo conserva coordenadas normalizadas en memoria para este juego.</p>
        </div>
      </div>
    `;
    this.root.classList.add('is-visible');
    this.title = this.root.querySelector<HTMLElement>('#calibration-title');
    this.detail = this.root.querySelector<HTMLElement>('#calibration-detail');
    this.progress = this.root.querySelector<HTMLElement>('#calibration-progress-bar');
    this.status = this.root.querySelector<HTMLElement>('#calibration-status');
    this.startButton = this.root.querySelector<HTMLButtonElement>('#calibration-start');
    this.cancelButton = this.root.querySelector<HTMLButtonElement>('#calibration-cancel');
    this.startButton?.addEventListener('click', this.startClick);
    this.cancelButton?.addEventListener('click', () => this.callbacks.onCancel());
  }

  public hide(): void {
    this.active = false;
    this.root.innerHTML = '';
    this.root.classList.remove('is-visible');
  }

  public update(pose: BodyPose | null, now: number): void {
    if (!this.active) return;
    if (pose?.valid) this.samples.push(pose);
    const elapsed = now - this.startedAt;
    const progress = Math.min(1, elapsed / 1800);
    if (this.progress) this.progress.style.width = `${progress * 100}%`;
    if (this.status) this.status.textContent = pose?.valid ? `Capturando postura · ${this.samples.length} muestras` : 'No detecto el cuerpo completo todavía…';
    if (progress >= 1) {
      this.active = false;
      const profile = calibrationFromSamples(this.samples, this.mirror, now);
      if (this.title) this.title.textContent = profile.sampleCount > 4 ? 'Área calibrada' : 'Área segura por defecto';
      if (this.detail) this.detail.textContent = profile.sampleCount > 4 ? 'Tu silueta quedó dentro de los límites azules. Ya puedes iniciar.' : 'No hubo suficientes muestras; usaremos un área amplia y conservadora.';
      if (this.status) this.status.textContent = `${profile.sampleCount} muestras válidas · tolerancia establecida`;
      if (this.startButton) {
        this.startButton.removeEventListener('click', this.startClick);
        this.startButton.disabled = false;
        this.startButton.textContent = 'Entrar al laberinto ↗';
        this.startButton.onclick = () => this.callbacks.onComplete(profile);
      }
      if (this.cancelButton) {
        this.cancelButton.disabled = false;
        this.cancelButton.textContent = 'Volver';
      }
    }
  }

  private begin(): void {
    if (this.active) return;
    this.active = true;
    this.startedAt = performance.now();
    this.samples = [];
    if (this.title) this.title.textContent = 'Mantén la posición';
    if (this.detail) this.detail.textContent = 'Quédate quieto un instante para medir los bordes de tu área jugable.';
    if (this.startButton) this.startButton.disabled = true;
    if (this.cancelButton) this.cancelButton.disabled = true;
  }
}
