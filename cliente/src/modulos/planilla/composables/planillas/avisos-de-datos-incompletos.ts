const LO_QUE_FALTA: Record<string, string> = {
  dpi: 'Falta su DPI. Complételo',
  nacimiento: 'Falta su fecha de nacimiento. Complételo',
  dpi_nacimiento: 'Faltan su DPI y su fecha de nacimiento. Complételos',
};

/** Dice solo el dato que falta; las planillas calculadas antes no lo traen y muestran el texto general. */
export function textoDeLoQueFalta(codigo: string, detalle: string | null | undefined): string | null {
  const falta = codigo === 'datos_incompletos' && detalle ? LO_QUE_FALTA[detalle] : undefined;
  return falta ? `${falta} desde su ficha y vuelva a calcular.` : null;
}
