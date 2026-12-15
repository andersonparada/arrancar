export interface PestanaDeLaPlanilla {
  clave: string;
  texto: string;
  /** Cuántos elementos hay, si conviene decirlo al lado del nombre. */
  cuenta?: number;
}

/**
 * Las secciones de la ficha: Recibos y Costo siempre; Novedades y Pagos solo con permiso de verlas (Pagos, solo cuando la
 * planilla ya se aprobó); la cuenta de avisos es la de recibos por revisar.
 */
export function pestanasDeLaPlanilla(datos: {
  recibos: number;
  novedades: number;
  porRevisar: number;
  veNovedades: boolean;
  pagos?: number | null;
}): PestanaDeLaPlanilla[] {
  const pestanas: PestanaDeLaPlanilla[] = [{ clave: 'recibos', texto: 'Recibos', cuenta: datos.recibos }];
  if (datos.veNovedades) pestanas.push({ clave: 'novedades', texto: 'Novedades', cuenta: datos.novedades });
  pestanas.push({ clave: 'avisos', texto: 'Avisos', cuenta: datos.porRevisar });
  if (datos.pagos !== undefined && datos.pagos !== null) {
    pestanas.push({ clave: 'pagos', texto: 'Pagos', cuenta: datos.pagos });
  }
  pestanas.push({ clave: 'costo', texto: 'Costo' });
  return pestanas;
}
