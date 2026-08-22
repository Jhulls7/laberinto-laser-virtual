import type { Point } from '../core/types';
import { clamp } from '../utils/math';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

export class WarningEffects {
  private readonly particles: Particle[] = [];
  private lastCollisionCount = 0;
  private impactUntil = 0;

  public notifyCollision(center: Point | null, now: number): void {
    this.impactUntil = now + 420;
    const origin = center ?? { x: 0.5, y: 0.5 };
    for (let index = 0; index < 18; index += 1) {
      const angle = (index / 18) * Math.PI * 2;
      const speed = 0.08 + (index % 4) * 0.012;
      this.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        size: 0.0025 + (index % 3) * 0.001,
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number, now: number, reducedMotion: boolean): void {
    const dt = reducedMotion ? 0.025 : 0.055;
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.96;
      particle.vy *= 0.96;
      particle.life -= reducedMotion ? 0.07 : 0.035;
      if (particle.life <= 0) this.particles.splice(index, 1);
    }
    ctx.save();
    for (const particle of this.particles) {
      ctx.globalAlpha = clamp(particle.life, 0, 1);
      ctx.fillStyle = '#ffbd5c';
      ctx.shadowColor = '#ff3b62';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(particle.x * width, particle.y * height, particle.size * width * (1 + (1 - particle.life)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (now < this.impactUntil) {
      const progress = 1 - (this.impactUntil - now) / 420;
      ctx.save();
      ctx.globalAlpha = (1 - progress) * 0.2;
      ctx.fillStyle = '#ff3b62';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  public syncCollisionCount(count: number, center: Point | null, now: number): void {
    if (count > this.lastCollisionCount) this.notifyCollision(center, now);
    this.lastCollisionCount = count;
  }
}
