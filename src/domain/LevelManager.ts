import type { BeamDefinition, CheckpointDefinition, LevelDefinition, Point, Rect, SafeZone } from '../core/types';

const zone = (id: string, left: number, top: number, right: number, bottom: number, label: string): SafeZone => ({
  id,
  rect: { left, top, right, bottom },
  label,
});

const beam = (
  id: string,
  label: string,
  pattern: BeamDefinition['pattern'],
  start: Point,
  end: Point,
  thickness: number,
  extras: Partial<BeamDefinition> = {},
): BeamDefinition => ({ id, label, pattern, start, end, thickness, ...extras });

function makeLevelDefinitions(): LevelDefinition[] {
  return [
    {
      id: 'neon-entry',
      number: 1,
      name: 'NEON ENTRY',
      subtitle: 'Aprende a leer el ritmo de la sala.',
      timeLimit: 75,
      lives: 3,
      start: { x: 0.13, y: 0.82 },
      goal: { x: 0.88, y: 0.53 },
      goalRadius: 0.105,
      beams: [
        beam('entry-h', 'Barrera horizontal', 'horizontal', { x: 0.06, y: 0.69 }, { x: 0.94, y: 0.69 }, 0.018),
        beam('entry-v', 'Barrera vertical', 'vertical', { x: 0.36, y: 0.13 }, { x: 0.36, y: 0.64 }, 0.018),
        beam('entry-diagonal', 'Corte diagonal', 'diagonal', { x: 0.46, y: 0.78 }, { x: 0.91, y: 0.33 }, 0.018),
        beam('entry-mobile', 'Barrido móvil', 'mobile', { x: 0.12, y: 0.47 }, { x: 0.84, y: 0.47 }, 0.017, {
          motion: { type: 'sinusoidal', axis: 'y', amplitude: 0.095, frequency: 0.42, phase: 0.4 },
        }),
        beam('entry-pulse', 'Ventana pulsante', 'safeWindow', { x: 0.64, y: 0.12 }, { x: 0.64, y: 0.46 }, 0.021, {
          safeWindow: { period: 4.2, openDuration: 1.35, phase: 0.5 },
        }),
      ],
      checkpoints: [
        { id: 'entry-c1', position: { x: 0.26, y: 0.78 }, radius: 0.13, label: 'GATE 01' },
        { id: 'entry-c2', position: { x: 0.51, y: 0.57 }, radius: 0.13, label: 'GATE 02' },
        { id: 'entry-c3', position: { x: 0.73, y: 0.48 }, radius: 0.13, label: 'GATE 03' },
      ],
      safeZones: [
        zone('entry-start', 0.05, 0.75, 0.2, 0.92, 'START'),
        zone('entry-goal', 0.81, 0.43, 0.95, 0.63, 'EXIT'),
      ],
    },
    {
      id: 'pulse-grid',
      number: 2,
      name: 'PULSE GRID',
      subtitle: 'Los haces cambian de ritmo. Espera la ventana.',
      timeLimit: 70,
      lives: 3,
      start: { x: 0.13, y: 0.8 },
      goal: { x: 0.87, y: 0.5 },
      goalRadius: 0.1,
      beams: [
        beam('grid-h1', 'Piso de escaneo', 'horizontal', { x: 0.06, y: 0.78 }, { x: 0.52, y: 0.78 }, 0.018),
        beam('grid-h2', 'Techo de escaneo', 'horizontal', { x: 0.52, y: 0.31 }, { x: 0.95, y: 0.31 }, 0.018),
        beam('grid-v1', 'Columna móvil', 'mobile', { x: 0.3, y: 0.1 }, { x: 0.3, y: 0.8 }, 0.016, {
          motion: { type: 'sinusoidal', axis: 'x', amplitude: 0.105, frequency: 0.34, phase: 1.2 },
        }),
        beam('grid-diagonal', 'Diagonal de presión', 'diagonal', { x: 0.25, y: 0.25 }, { x: 0.78, y: 0.77 }, 0.017),
        beam('grid-window', 'Ventana de seguridad', 'safeWindow', { x: 0.61, y: 0.12 }, { x: 0.61, y: 0.64 }, 0.021, {
          safeWindow: { period: 3.6, openDuration: 1.05, phase: 1.7 },
        }),
        beam('grid-pulse', 'Pulso superior', 'pulsing', { x: 0.7, y: 0.21 }, { x: 0.94, y: 0.21 }, 0.018, {
          motion: { type: 'pulse', axis: 'both', amplitude: 0, frequency: 0.78, phase: 0.1 },
        }),
      ],
      checkpoints: [
        { id: 'grid-c1', position: { x: 0.24, y: 0.68 }, radius: 0.12, label: 'GRID 01' },
        { id: 'grid-c2', position: { x: 0.47, y: 0.5 }, radius: 0.12, label: 'GRID 02' },
        { id: 'grid-c3', position: { x: 0.7, y: 0.38 }, radius: 0.12, label: 'GRID 03' },
      ],
      safeZones: [
        zone('grid-start', 0.05, 0.72, 0.19, 0.9, 'START'),
        zone('grid-safe', 0.42, 0.44, 0.56, 0.59, 'SAFE'),
        zone('grid-goal', 0.81, 0.4, 0.96, 0.61, 'EXIT'),
      ],
    },
    {
      id: 'redline-finale',
      number: 3,
      name: 'REDLINE FINALE',
      subtitle: 'Última cámara: cuerpo, ritmo y precisión.',
      timeLimit: 65,
      lives: 4,
      start: { x: 0.12, y: 0.81 },
      goal: { x: 0.88, y: 0.5 },
      goalRadius: 0.1,
      beams: [
        beam('final-h', 'Cruz roja', 'horizontal', { x: 0.08, y: 0.6 }, { x: 0.9, y: 0.6 }, 0.017),
        beam('final-v1', 'Aguja izquierda', 'vertical', { x: 0.26, y: 0.14 }, { x: 0.26, y: 0.78 }, 0.017),
        beam('final-v2', 'Aguja derecha', 'vertical', { x: 0.76, y: 0.22 }, { x: 0.76, y: 0.86 }, 0.017),
        beam('final-sweep', 'Barrido doble', 'mobile', { x: 0.1, y: 0.36 }, { x: 0.9, y: 0.36 }, 0.016, {
          motion: { type: 'sinusoidal', axis: 'y', amplitude: 0.14, frequency: 0.27, phase: 0.9 },
        }),
        beam('final-diagonal', 'Último corte', 'diagonal', { x: 0.42, y: 0.14 }, { x: 0.92, y: 0.8 }, 0.018),
        beam('final-window', 'Brecha de salida', 'safeWindow', { x: 0.55, y: 0.18 }, { x: 0.55, y: 0.72 }, 0.021, {
          safeWindow: { period: 4.8, openDuration: 1.2, phase: 0.7 },
        }),
      ],
      checkpoints: [
        { id: 'final-c1', position: { x: 0.22, y: 0.74 }, radius: 0.12, label: 'RED 01' },
        { id: 'final-c2', position: { x: 0.48, y: 0.52 }, radius: 0.12, label: 'RED 02' },
        { id: 'final-c3', position: { x: 0.73, y: 0.45 }, radius: 0.12, label: 'RED 03' },
      ],
      safeZones: [
        zone('final-start', 0.05, 0.73, 0.18, 0.91, 'START'),
        zone('final-safe', 0.39, 0.44, 0.49, 0.59, 'SAFE'),
        zone('final-goal', 0.81, 0.4, 0.96, 0.61, 'EXIT'),
      ],
    },
  ];
}

export class LevelManager {
  private readonly levels = makeLevelDefinitions();
  private index = 0;

  public reset(): LevelDefinition {
    this.index = 0;
    return this.current();
  }

  public current(): LevelDefinition {
    return this.levels[this.index];
  }

  public currentIndex(): number {
    return this.index;
  }

  public advance(): LevelDefinition | null {
    if (this.index >= this.levels.length - 1) return null;
    this.index += 1;
    return this.current();
  }

  public get total(): number {
    return this.levels.length;
  }

  public all(): readonly LevelDefinition[] {
    return this.levels;
  }
}

export function rectContainsPoint(rect: Rect, point: Point): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}

export function checkpointSummary(checkpoints: CheckpointDefinition[]): string {
  return checkpoints.map((checkpoint) => checkpoint.label).join(' → ');
}
