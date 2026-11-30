import type { Contrato } from '../../servicios/contratos.api';

const RANGO_DEL_ESTADO = { vigente: 0, terminado: 1, anulado: 2 } as const;

/** Primero los vigentes, luego los terminados y al final los anulados; dentro de cada grupo, el más reciente primero. */
export function ordenarContratosDeLaParcela(contratos: Contrato[]): Contrato[] {
  return [...contratos].sort(
    (a, b) => RANGO_DEL_ESTADO[a.estado] - RANGO_DEL_ESTADO[b.estado] || b.fechaDeInicio.localeCompare(a.fechaDeInicio),
  );
}
