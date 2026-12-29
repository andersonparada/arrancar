import { ResolucionNoValida, ResolucionYaCerrada } from './errores.js';

export const CLASES_DE_RESOLUCION = ['pago_directo_isr', 'exencion_de_isr'] as const;
export type ClaseDeResolucion = (typeof CLASES_DE_RESOLUCION)[number];

/** Una resolución de la SAT y el tiempo en que rige. Las fechas son `aaaa-mm-dd`; sin `vigenteHasta`, sigue vigente. */
export interface ResolucionFiscal {
  clase: ClaseDeResolucion;
  numero: string;
  fecha: string;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

/** La resolución de esa clase que rige en `dia`, o `null`. Las vigencias de una clase no se cruzan. */
export function resolucionVigente<R extends ResolucionFiscal>(
  resoluciones: readonly R[],
  { clase, dia }: { clase: ClaseDeResolucion; dia: string },
): R | null {
  const rige = (r: R) => r.clase === clase && r.vigenteDesde <= dia && (r.vigenteHasta ?? dia) >= dia;
  return resoluciones.find(rige) ?? null;
}

/** @throws ResolucionNoValida si termina antes de empezar. */
export function validarResolucion(resolucion: ResolucionFiscal): ResolucionFiscal {
  const { vigenteDesde, vigenteHasta } = resolucion;
  if (vigenteHasta !== null && vigenteHasta < vigenteDesde) {
    throw new ResolucionNoValida('La resolución no puede terminar antes de empezar a regir.');
  }
  return resolucion;
}

/** Cerrar es ponerle el último día en que rigió; no se borra. */
export function cerrarResolucion<R extends ResolucionFiscal>(resolucion: R, ultimoDia: string): R {
  if (resolucion.vigenteHasta !== null) throw new ResolucionYaCerrada();
  validarResolucion({ ...resolucion, vigenteHasta: ultimoDia });
  return { ...resolucion, vigenteHasta: ultimoDia };
}
