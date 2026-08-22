export const designTokens = {
  colors: {
    ink: '#070a12',
    surface: '#0d1220',
    surfaceRaised: '#131c30',
    line: '#263553',
    text: '#e8f2ff',
    muted: '#8fa3c2',
    cyan: '#48e0ff',
    blue: '#448bff',
    red: '#ff3b62',
    amber: '#ffbd5c',
    green: '#4df6a0',
  },
  radii: { sm: '8px', md: '14px', lg: '24px' },
  shadows: { panel: '0 22px 70px rgba(0, 0, 0, 0.35)', glow: '0 0 32px rgba(72, 224, 255, 0.18)' },
  durations: { fast: '140ms', normal: '260ms', cinematic: '720ms' },
} as const;

const tokenStyle = `
:root {
  --ink: ${designTokens.colors.ink};
  --surface: ${designTokens.colors.surface};
  --surface-raised: ${designTokens.colors.surfaceRaised};
  --line: ${designTokens.colors.line};
  --text: ${designTokens.colors.text};
  --muted: ${designTokens.colors.muted};
  --cyan: ${designTokens.colors.cyan};
  --blue: ${designTokens.colors.blue};
  --red: ${designTokens.colors.red};
  --amber: ${designTokens.colors.amber};
  --green: ${designTokens.colors.green};
  --radius-sm: ${designTokens.radii.sm};
  --radius-md: ${designTokens.radii.md};
  --radius-lg: ${designTokens.radii.lg};
  --shadow-panel: ${designTokens.shadows.panel};
  --shadow-glow: ${designTokens.shadows.glow};
  --duration-fast: ${designTokens.durations.fast};
  --duration-normal: ${designTokens.durations.normal};
  --duration-cinematic: ${designTokens.durations.cinematic};
}
`;

export function applyDesignTokens(doc: Document): void {
  if (doc.getElementById('labyrinth-design-tokens')) return;
  const style = doc.createElement('style');
  style.id = 'labyrinth-design-tokens';
  style.textContent = tokenStyle;
  doc.head.append(style);
}
