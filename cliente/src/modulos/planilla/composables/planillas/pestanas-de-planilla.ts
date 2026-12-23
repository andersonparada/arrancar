export interface PestanaDeLaPlanilla {
  clave: string;
  texto: string;
  /** Cuántos elementos hay, si conviene decirlo al lado del nombre. */
  cuenta?: number;
}

/**
 * Las secciones de la ficha: Recibos y Costo siempre; Novedades y Pagos solo con permiso de verlas (Pagos, solo cuando la
 * planilla ya se aprobó; Cómputo, solo en un finiquito; Jornadas, solo si quedan sin pagar); la cuenta de avisos es la de recibos por revisar.
 */
export function pestanasDeLaPlanilla(datos: {
  recibos: number;
  novedades: number;
  porRevisar: number;
  veNovedades: boolean;
  pagos?: number | null;
  /** Cuántos cómputos tiene la planilla de finiquito; `null` en las demás planillas, que no tienen esa pestaña. */
  computos?: number | null;
  /** Jornadas de cuadrilla que la planilla no paga; sin ninguna, no hay pestaña. */
  jornadas?: number;
}): PestanaDeLaPlanilla[] {
  const pestanas: PestanaDeLaPlanilla[] = [{ clave: 'recibos', texto: 'Recibos', cuenta: datos.recibos }];
  if (datos.veNovedades) pestanas.push({ clave: 'novedades', texto: 'Novedades', cuenta: datos.novedades });
  pestanas.push({ clave: 'avisos', texto: 'Avisos', cuenta: datos.porRevisar });
  if (datos.pagos !== undefined && datos.pagos !== null) {
    pestanas.push({ clave: 'pagos', texto: 'Pagos', cuenta: datos.pagos });
  }
  if (datos.computos !== undefined && datos.computos !== null) {
    pestanas.push({ clave: 'computo', texto: 'Cómputo', cuenta: datos.computos });
  }
  if (datos.jornadas) pestanas.push({ clave: 'jornadas', texto: 'Jornadas sin repartir', cuenta: datos.jornadas });
  pestanas.push({ clave: 'costo', texto: 'Costo' });
  return pestanas;
}
