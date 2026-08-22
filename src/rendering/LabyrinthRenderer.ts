import type { AppPhase, BodyPose, GameSnapshot, LevelDefinition, ActiveBeam, VisionMetrics } from '../core/types';
import { clamp, easeOutCubic, formatTime } from '../utils/math';
import { BeamRenderer } from './BeamRenderer';
import { WarningEffects } from './WarningEffects';

export interface RenderFrame {
  now: number;
  phase: AppPhase;
  level: LevelDefinition;
  beams: readonly ActiveBeam[];
  game: GameSnapshot;
  pose: BodyPose | null;
  metrics: VisionMetrics;
  reducedMotion: boolean;
  diagnostics: boolean;
}

export class LabyrinthRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly beams = new BeamRenderer();
  private readonly effects = new WarningEffects();
  private width = 1;
  private height = 1;
  private pixelRatio = 1;

  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!context) throw new Error('Canvas 2D no disponible en este navegador.');
    this.context = context;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.pixelRatio);
    this.canvas.height = Math.floor(this.height * this.pixelRatio);
    this.context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
  }

  public render(frame: RenderFrame): void {
    const { context: ctx, width, height } = this;
    if (this.canvas.width / this.pixelRatio !== Math.floor(this.width) || this.canvas.height / this.pixelRatio !== Math.floor(this.height)) this.resize();
    this.drawBackground(ctx, width, height, frame.now, frame.reducedMotion);
    this.drawZones(ctx, frame.level, width, height, frame.now, frame.reducedMotion);
    for (const beam of frame.beams) this.beams.draw(ctx, beam, width, height, frame.now, frame.reducedMotion);
    this.drawCheckpoints(ctx, frame.level, frame.game, width, height, frame.now, frame.reducedMotion);
    this.drawPose(ctx, frame.pose, width, height, frame.diagnostics);
    this.effects.syncCollisionCount(frame.game.collisions, frame.pose?.center ?? null, frame.now);
    this.effects.render(ctx, width, height, frame.now, frame.reducedMotion);
    this.drawChrome(ctx, frame, width, height);
  }

  private drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number, now: number, reducedMotion: boolean): void {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#070a12');
    gradient.addColorStop(0.56, '#0a1020');
    gradient.addColorStop(1, '#07111b');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = '#2a4269';
    ctx.lineWidth = 1;
    const gridSize = Math.max(30, Math.min(width, height) * 0.055);
    const drift = reducedMotion ? 0 : (now * 0.012) % gridSize;
    for (let x = -gridSize + drift; x < width + gridSize; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = -gridSize + drift * 0.5; y < height + gridSize; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
    const vignette = ctx.createRadialGradient(width * 0.5, height * 0.5, height * 0.16, width * 0.5, height * 0.5, height * 0.72);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  private drawZones(ctx: CanvasRenderingContext2D, level: LevelDefinition, width: number, height: number, now: number, reducedMotion: boolean): void {
    for (const safeZone of level.safeZones) {
      const x = safeZone.rect.left * width;
      const y = safeZone.rect.top * height;
      const zoneWidth = (safeZone.rect.right - safeZone.rect.left) * width;
      const zoneHeight = (safeZone.rect.bottom - safeZone.rect.top) * height;
      const pulse = reducedMotion ? 0.12 : 0.1 + Math.sin(now * 0.003) * 0.035;
      ctx.save();
      ctx.globalAlpha = 0.16 + pulse;
      ctx.fillStyle = safeZone.id.includes('goal') ? '#4df6a0' : '#448bff';
      ctx.fillRect(x, y, zoneWidth, zoneHeight);
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = safeZone.id.includes('goal') ? '#4df6a0' : '#48e0ff';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 7]);
      ctx.strokeRect(x, y, zoneWidth, zoneHeight);
      ctx.setLineDash([]);
      this.drawTinyLabel(ctx, safeZone.label, x + 8, y + 16, safeZone.id.includes('goal') ? '#4df6a0' : '#48e0ff');
      ctx.restore();
    }
    const goalX = level.goal.x * width;
    const goalY = level.goal.y * height;
    const radius = level.goalRadius * Math.min(width, height);
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = '#4df6a0';
    ctx.shadowColor = '#4df6a0';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(goalX, goalY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(goalX, goalY, radius * 0.54, 0, Math.PI * 2);
    ctx.stroke();
    this.drawTinyLabel(ctx, 'EXIT', goalX - 15, goalY + 4, '#4df6a0');
    ctx.restore();
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D, level: LevelDefinition, game: GameSnapshot, width: number, height: number, now: number, reducedMotion: boolean): void {
    level.checkpoints.forEach((checkpoint, index) => {
      const reached = index < game.checkpoints.reached;
      const x = checkpoint.position.x * width;
      const y = checkpoint.position.y * height;
      const radius = Math.max(7, checkpoint.radius * Math.min(width, height) * 0.16);
      const pulse = reducedMotion ? 0 : Math.sin(now * 0.004 + index) * 1.5;
      ctx.save();
      ctx.globalAlpha = reached ? 0.9 : 0.56;
      ctx.strokeStyle = reached ? '#4df6a0' : '#48e0ff';
      ctx.lineWidth = reached ? 3 : 1.4;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = reached ? 16 : 8;
      ctx.beginPath();
      ctx.arc(x, y, radius + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = reached ? '#4df6a0' : '#102e46';
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  private drawPose(ctx: CanvasRenderingContext2D, pose: BodyPose | null, width: number, height: number, diagnostics: boolean): void {
    if (!pose || pose.status === 'lost') return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const segment of pose.segments) {
      const alpha = clamp(segment.confidence * 0.9 + 0.1, 0.25, 1);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = segment.confidence > 0.72 ? '#d8f7ff' : '#ffbd5c';
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 8;
      ctx.lineWidth = Math.max(2.5, Math.min(width, height) * 0.008);
      ctx.beginPath();
      ctx.moveTo(segment.a.x * width, segment.a.y * height);
      ctx.lineTo(segment.b.x * width, segment.b.y * height);
      ctx.stroke();
      if (diagnostics) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#48e0ff';
        ctx.beginPath();
        ctx.arc(segment.a.x * width, segment.a.y * height, 3, 0, Math.PI * 2);
        ctx.arc(segment.b.x * width, segment.b.y * height, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (pose.center) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = pose.status === 'tracking' ? '#48e0ff' : '#ffbd5c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pose.center.x * width, pose.center.y * height, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawChrome(ctx: CanvasRenderingContext2D, frame: RenderFrame, width: number, height: number): void {
    const { game, phase } = frame;
    if (phase === 'degradedTracking' || game.trackingLost) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 189, 92, 0.14)';
      ctx.fillRect(0, 0, width, height);
      ctx.textAlign = 'center';
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#ffbd5c';
      ctx.fillText('TRACKING EN PAUSA · VUELVE AL MARCO', width * 0.5, height * 0.5);
      ctx.restore();
    }
    if (game.status === 'impact') {
      const remaining = clamp((game.impactUntil - frame.now) / 420, 0, 1);
      ctx.save();
      ctx.globalAlpha = remaining * 0.75;
      ctx.strokeStyle = '#ff3b62';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, width - 16, height - 16);
      ctx.textAlign = 'center';
      ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#ffd4dc';
      ctx.fillText('IMPACTO', width * 0.5, 34);
      ctx.restore();
    }
    if (game.status === 'transition') {
      const progress = clamp(1 - (game.transitionUntil - frame.now) / 1800, 0, 1);
      ctx.save();
      ctx.fillStyle = `rgba(7, 10, 18, ${0.18 + easeOutCubic(progress) * 0.62})`;
      ctx.fillRect(0, 0, width, height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#48e0ff';
      ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('CÁMARA DESPEJADA', width * 0.5, height * 0.46);
      ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#8fa3c2';
      ctx.fillText('sincronizando siguiente nivel…', width * 0.5, height * 0.46 + 24);
      ctx.restore();
    }
    if (frame.diagnostics) {
      ctx.save();
      ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = 'rgba(232, 242, 255, 0.58)';
      ctx.fillText(`${Math.round(frame.metrics.fps)} FPS · ${Math.round(frame.metrics.inferenceMs)} ms · ${frame.metrics.source.toUpperCase()}`, 16, height - 15);
      ctx.restore();
    }
  }

  private drawTinyLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
    ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
}
