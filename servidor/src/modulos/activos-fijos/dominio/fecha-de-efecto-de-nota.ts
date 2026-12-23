/**
 * Desde cuándo cuenta una nota de crédito (CT-ORI-g, C-7 y C-8): la mayor entre su emisión y el inicio de la empresa;
 * sin fecha de inicio, su emisión.
 */
export function fechaDeEfectoDeNota(
  fechaEmision: string,
  fechaDeInicio: string | null,
): { fecha: string; porElInicio: boolean } {
  return fechaDeInicio && fechaDeInicio > fechaEmision
    ? { fecha: fechaDeInicio, porElInicio: true }
    : { fecha: fechaEmision, porElInicio: false };
}
