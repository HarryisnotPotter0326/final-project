import Aura from '@primeuix/themes/aura';
import Lara from '@primeuix/themes/lara';
import Material from '@primeuix/themes/material';
import Nora from '@primeuix/themes/nora';

export const PRIME_NG_THEME_PRESET = Lara;

export const PRIME_NG_THEME_OPTIONS = {
  darkModeSelector: '[data-theme="dark"]',
  cssLayer: false,
};

export const PRIME_NG_THEME_CHOICES = {
  aura: Aura,
  lara: Lara,
  material: Material,
  nora: Nora,
};
