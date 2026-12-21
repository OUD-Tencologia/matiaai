/**
 * MATIA design tokens — single source of truth for the visual identity.
 *
 * These values feed the PrimeNG preset (matia-preset.ts), which publishes every token as a CSS
 * custom property (`--p-primary-600`, `--p-matia-space-4`, ...). Components and page styles must
 * only consume those variables (see src/styles/_tokens.scss). Changing a value here changes the
 * whole application.
 */

/** Navy scale generated from the brand navy #003F88 (600). */
export const navy = {
  50: '#f2f5f9',
  100: '#e0e8f1',
  200: '#bfcfe1',
  300: '#94aecd',
  400: '#527cae',
  500: '#00509d', // navy-mid da marca
  600: '#003f88',
  700: '#00326d',
  800: '#00296b', // navy-deep da marca
  900: '#002044',
  950: '#001630',
} as const;

/** Gold scale generated from the brand gold #FEC601 (600). */
export const gold = {
  50: '#fffcf2',
  100: '#fff8e1',
  200: '#fff1c0',
  300: '#ffe794',
  400: '#fed852',
  500: '#fecd1f',
  600: '#fec601',
  700: '#cb9e01',
  800: '#a37f01',
  900: '#7f6300',
  950: '#594500',
} as const;

/** Escalas de apoio (status, destaque e neutros) — base Tailwind, já usadas pelas telas. */
export const neutral = {
  50: '#f8fafc',
  100: '#f1f5f9',
  200: '#e2e8f0',
  300: '#cbd5e1',
  400: '#94a3b8',
  500: '#64748b',
  600: '#475569',
  700: '#334155',
  800: '#1e293b',
  900: '#0f172a',
} as const;
export const success = {
  50: '#ecfdf5',
  100: '#d1fae5',
  400: '#34d399',
  500: '#10b981',
  600: '#059669',
  700: '#047857',
  800: '#065f46',
} as const;
export const danger = {
  50: '#fef2f2',
  100: '#fee2e2',
  400: '#f87171',
  500: '#ef4444',
  600: '#dc2626',
  700: '#b91c1c',
  800: '#991b1b',
} as const;
export const info = {
  50: '#eff6ff',
  100: '#dbeafe',
  400: '#60a5fa',
  500: '#3b82f6',
  600: '#2563eb',
  700: '#1d4ed8',
  800: '#1e40af',
} as const;
export const warn = {
  50: '#fffbeb',
  100: '#fef3c7',
  400: '#fbbf24',
  500: '#f59e0b',
  600: '#d97706',
  700: '#b45309',
  800: '#92400e',
} as const;
export const accent = {
  50: '#f5f3ff',
  100: '#ede9fe',
  400: '#a78bfa',
  500: '#8b5cf6',
  600: '#7c3aed',
  700: '#6d28d9',
  800: '#5b21b6',
} as const;

export const matiaTokens = {
  color: {
    gold,
    neutral,
    success,
    danger,
    info,
    warn,
    accent,
    brand: {
      purpleDark: '#1b0045',
      purpleMid: '#2d0060',
      night: '#00122e', // fundo das telas de autenticação
    },
    /**
     * Folha impressa simulada (prévias do papel timbrado, da assinatura e miniaturas de layout):
     * cores do documento Word, independentes do tema da interface.
     */
    paper: {
      bg: '#ffffff',
      ink: '#1a1a1a',
      inkSoft: '#333333',
      muted: '#555555',
      faint: '#777777',
      rule: '#e4e7eb',
      sketch: '#ccccdd',
      check: '#eeeeee',
    },
    /** Ícones de tipo de arquivo (azul do Word). */
    file: { docx: '#2b579a' },
    /** Cores de identidade dos provedores de IA (badges na Config. LLMs). */
    provider: {
      anthropic: '#cc785c',
      google: '#4285f4',
      openai: '#10a37f',
      other: '#f76b15',
    },
    bg: {
      app: '#eef5fb',
      surface: '#ffffff',
      subtle: '#f6f9fc',
      sidebar: '#00296b',
      sidebarHover: 'rgba(254, 198, 1, 0.10)',
      overlay: 'rgba(0, 22, 48, 0.55)',
    },
    border: {
      default: '#e0e6ed',
      strong: '#c5cfdb',
      gold: 'rgba(254, 198, 1, 0.25)',
    },
    goldGlow: 'rgba(254, 198, 1, 0.15)',
    text: {
      default: '#1a1a2e',
      muted: '#596070', // AA on white and on bg.app
      inverse: '#ffffff',
      inverseMuted: 'rgba(255, 255, 255, 0.70)',
      inverseFaint: 'rgba(255, 255, 255, 0.40)',
      link: '#003f88',
    },
    feedback: {
      success: '#15803d',
      successBg: '#dcfce7',
      info: '#1d4ed8',
      infoBg: '#dbeafe',
      warn: '#b45309',
      warnBg: '#fef3c7',
      danger: '#dc2626',
      dangerHover: '#b91c1c',
      dangerBg: '#fee2e2',
      neutral: '#475569',
      neutralBg: '#f1f5f9',
    },
  },
  font: {
    display: "'Cormorant Garamond', Georgia, serif",
    body: "'Atkinson Hyperlegible Next', 'Segoe UI', Arial, sans-serif",
    mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
  },
  textSize: {
    '2xs': '0.625rem', // 10px
    xs: '0.75rem', // 12px
    sm: '0.875rem', // 14px
    md: '1rem', // 16px
    lg: '1.125rem', // 18px
    xl: '1.25rem', // 20px
    '2xl': '1.5rem', // 24px
    '3xl': '1.875rem', // 30px
    '4xl': '2.25rem', // 36px
    '5xl': '3rem', // 48px
    // Tamanhos de destaque (ilustrações, números grandes e ícones decorativos)
    '6xl': '3.75rem', // 60px
    '7xl': '5rem', // 80px
    '8xl': '7rem', // 112px
    // Folha simulada (prévias): tamanhos em px da página A4 de 595 × 842 px, escalada pelo componente
    paperTiny: '7px',
    paperXs: '7.5px',
    paperSm: '8px',
    paperMd: '9px',
    paperLg: '13px',
    paperXl: '15px',
    paperXxl: '17px',
  },
  weight: { regular: '400', medium: '500', semibold: '600' },
  leading: { tight: '1.25', normal: '1.5', relaxed: '1.7' },
  space: {
    0: '0',
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    5: '1.25rem',
    6: '1.5rem',
    8: '2rem',
    10: '2.5rem',
    12: '3rem',
  },
  radius: { xs: '2px', sm: '4px', md: '8px', lg: '12px', xl: '16px', full: '9999px' },
  shadow: {
    sm: '0 1px 2px rgba(0, 22, 48, 0.06)',
    md: '0 4px 12px rgba(0, 22, 48, 0.08)',
    lg: '0 12px 32px rgba(0, 22, 48, 0.16)',
    focus: '0 0 0 3px rgba(254, 198, 1, 0.55)',
    /** Folha de papel sobre a tela (prévias de documento) */
    paper: '0 2px 10px rgba(0, 0, 0, 0.12)',
    /** Destaque temporário (mensagem aberta por "Meus Documentos") */
    highlight: '0 0 0 6px var(--p-primary-50), 0 0 0 8px var(--p-primary-300)',
  },
  /** Camadas — mantém os valores já usados pelas telas para não alterar o empilhamento. */
  z: {
    base: '1',
    raised: '2',
    local: '10',
    sticky: '100',
    sidebar: '999',
    header: '1000',
    overlay: '2000',
  },
  gradient: {
    navy: 'linear-gradient(160deg, #00509d 0%, #00296b 100%)',
    purple: 'linear-gradient(135deg, #1b0045 0%, #2d0060 50%, #00296b 100%)',
    gold: 'linear-gradient(135deg, #fec601 0%, #ffd500 50%, #ffc600 100%)',
  },
  duration: { fast: '120ms', normal: '200ms', slow: '320ms' },
  easing: { standard: 'cubic-bezier(0.2, 0, 0, 1)' },
  control: { height: { sm: '2rem', md: '2.5rem', lg: '3rem' } },
  modal: { width: { sm: '400px', md: '560px', lg: '800px' } },
} as const;
