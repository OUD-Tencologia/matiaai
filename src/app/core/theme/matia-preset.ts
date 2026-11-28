import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { gold, matiaTokens as t, navy, neutral } from './matia-tokens';

/**
 * PrimeNG preset derived from the MATIA tokens. PrimeNG emits every token below as a CSS variable,
 * including the custom `extend.matia.*` group (e.g. `--p-matia-space-4`, `--p-matia-color-gold-600`).
 */
export const MatiaPreset = definePreset(Aura, {
  semantic: {
    primary: navy,
    focusRing: { width: '3px', style: 'solid', color: gold[400], offset: '1px' },
    borderRadius: { none: '0', xs: t.radius.sm, sm: t.radius.sm, md: t.radius.md, lg: t.radius.lg, xl: t.radius.xl },
    transitionDuration: t.duration.normal,
    formField: {
      paddingX: t.space[3],
      paddingY: t.space[2],
      sm: { fontSize: t.textSize.sm, paddingX: t.space[2], paddingY: t.space[1] },
      lg: { fontSize: t.textSize.lg, paddingX: t.space[4], paddingY: t.space[3] },
      borderRadius: t.radius.md,
      focusRing: { width: '0', style: 'none', color: 'transparent', offset: '0', shadow: t.shadow.focus },
      transitionDuration: t.duration.fast,
    },
    overlay: {
      select: { borderRadius: t.radius.md, shadow: t.shadow.md },
      popover: { borderRadius: t.radius.md, padding: t.space[3], shadow: t.shadow.md },
      modal: { borderRadius: t.radius.lg, padding: t.space[6], shadow: t.shadow.lg },
      navigation: { shadow: t.shadow.md },
    },
    content: { borderRadius: t.radius.md },
    colorScheme: {
      light: {
        primary: {
          color: navy[600],
          contrastColor: '#ffffff',
          hoverColor: navy[700],
          activeColor: navy[800],
        },
        highlight: {
          background: navy[50],
          focusBackground: navy[100],
          color: navy[700],
          focusColor: navy[800],
        },
        text: {
          color: t.color.text.default,
          hoverColor: t.color.text.default,
          mutedColor: t.color.text.muted,
          hoverMutedColor: t.color.text.default,
        },
        surface: { 0: '#ffffff', ...neutral, 950: '#020617' },
        content: {
          background: t.color.bg.surface,
          hoverBackground: t.color.bg.subtle,
          borderColor: t.color.border.default,
          color: t.color.text.default,
          hoverColor: t.color.text.default,
        },
        overlay: {
          select: { background: t.color.bg.surface, borderColor: t.color.border.default, color: t.color.text.default },
          popover: { background: t.color.bg.surface, borderColor: t.color.border.default, color: t.color.text.default },
          modal: { background: t.color.bg.surface, borderColor: t.color.border.default, color: t.color.text.default },
        },
        formField: {
          background: t.color.bg.surface,
          disabledBackground: t.color.feedback.neutralBg,
          disabledColor: t.color.text.muted,
          iconColor: t.color.text.muted,
          floatLabelColor: t.color.text.muted,
          floatLabelFocusColor: navy[600],
          invalidPlaceholderColor: t.color.feedback.danger,
          shadow: t.shadow.sm,
          borderColor: t.color.border.default,
          hoverBorderColor: t.color.border.strong,
          focusBorderColor: navy[500],
          invalidBorderColor: t.color.feedback.danger,
          color: t.color.text.default,
          placeholderColor: t.color.text.muted,
        },
      },
    },
  },
  /**
   * Ajustes por componente (FR-014). Campos de formulário (inputtext, password, inputmask, select)
   * herdam de `semantic.formField`; aqui fica só o que é específico de cada componente.
   */
  components: {
    inputotp: {
      root: { gap: t.space[2] },
      input: { width: t.control.height.md, sm: { width: t.control.height.sm }, lg: { width: t.control.height.lg } },
    },
    password: {
      meter: { borderRadius: t.radius.full, height: t.space[1] },
      content: { gap: t.space[2] },
      colorScheme: {
        light: {
          strength: {
            weakBackground: t.color.feedback.danger,
            mediumBackground: t.color.warn[500],
            strongBackground: t.color.feedback.success,
          },
        },
      },
    },
    select: {
      option: { padding: `${t.space[2]} ${t.space[3]}`, borderRadius: t.radius.sm },
      list: { padding: t.space[1], gap: '2px' },
    },
    tooltip: {
      root: { maxWidth: '20rem', padding: `${t.space[2]} ${t.space[3]}`, borderRadius: t.radius.sm, shadow: t.shadow.md },
      colorScheme: { light: { root: { background: navy[900], color: t.color.text.inverse } } },
    },
    drawer: {
      root: { background: t.color.bg.surface, borderColor: t.color.border.default, shadow: t.shadow.lg },
      header: { padding: t.space[6] },
      title: { fontSize: t.textSize.xl, fontWeight: t.weight.semibold },
      content: { padding: `0 ${t.space[6]} ${t.space[6]} ${t.space[6]}` },
      footer: { padding: t.space[6] },
    },
    skeleton: {
      root: { borderRadius: t.radius.sm },
      colorScheme: { light: { root: { background: neutral[200], animationBackground: 'rgba(255, 255, 255, 0.5)' } } },
    },
    datatable: {
      headerCell: {
        background: t.color.bg.subtle,
        color: t.color.text.muted,
        borderColor: t.color.border.default,
        padding: `${t.space[3]} ${t.space[4]}`,
      },
      columnTitle: { fontWeight: t.weight.semibold },
      row: { background: t.color.bg.surface, hoverBackground: t.color.bg.subtle, color: t.color.text.default },
      bodyCell: { borderColor: t.color.border.default, padding: `${t.space[3]} ${t.space[4]}` },
      footerCell: { background: t.color.bg.subtle, borderColor: t.color.border.default, padding: `${t.space[3]} ${t.space[4]}` },
    },
  },
  extend: {
    matia: {
      color: t.color,
      font: t.font,
      textSize: t.textSize,
      weight: t.weight,
      leading: t.leading,
      space: t.space,
      radius: t.radius,
      shadow: t.shadow,
      z: t.z,
      gradient: t.gradient,
      duration: t.duration,
      easing: t.easing,
      control: t.control,
      modal: t.modal,
    },
  },
});
