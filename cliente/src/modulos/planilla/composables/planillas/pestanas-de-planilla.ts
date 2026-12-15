export interface PestanaDeLaPlanilla {
  clave: string;
  texto: string;
  /** Cuántos elementos hay, si conviene decirlo al lado del nombre. */
  cuenta?: number;
}

/** Las secciones de la ficha: Recibos y Costo siempre; Novedades solo con permiso de verlas; la cuenta de avisos es la de recibos por revisar. */
export function pestanasDeLaPlanilla(datos: {
  recibos: number;
  novedades: number;
  porRevisar: number;
  veNovedades: boolean;
}): PestanaDeLaPlanilla[] {
  const pestanas: PestanaDeLaPlanilla[] = [{ clave: 'recibos', texto: 'Recibos', cuenta: datos.recibos }];
  if (datos.veNovedades) pestanas.push({ clave: 'novedades', texto: 'Novedades', cuenta: datos.novedades });
  pestanas.push({ clave: 'avisos', texto: 'Avisos', cuenta: datos.porRevisar }, { clave: 'costo', texto: 'Costo' });
  return pestanas;
}
