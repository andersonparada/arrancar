export const AVISO_DE_FICHA_SIN_IDENTIFICACION =
  'Esta ficha no tiene NIT ni DPI. Anótelo para saber a quién se le debe este saldo.';

/** «CF» escrito en el NIT no identifica a nadie. */
const SIN_NIT = /^\s*(c\s*[./]?\s*f\.?)?\s*$/i;

export const tieneIdentificacion = ({ nit, dpi }: { nit: string | null; dpi: string | null }): boolean =>
  !!dpi?.trim() || !SIN_NIT.test(nit ?? '');
