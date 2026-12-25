import { NotaDelCobroPorContabilizar } from './errores-de-hechos.js';

interface LineaAsentada {
  cuentaId: string;
  debe: number;
  haber: number;
}

/**
 * La cuenta que un documento dejó abonada: la única con saldo acreedor entre sus partidas vigentes (una
 * reclasificación la cambia).
 * @throws NotaDelCobroPorContabilizar si no hay ninguna o son varias.
 */
export function cuentaAbonada(lineas: readonly LineaAsentada[]): string {
  const netas = new Map<string, number>();
  for (const { cuentaId, debe, haber } of lineas) netas.set(cuentaId, (netas.get(cuentaId) ?? 0) + haber - debe);
  const abonadas = [...netas].filter(([, neto]) => neto > 0);
  if (abonadas.length !== 1) throw new NotaDelCobroPorContabilizar();
  return abonadas[0]![0];
}
