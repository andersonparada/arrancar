/** La existencia de un lote en la bodega de la caja. */
export interface LoteDelMostradorDto {
  id: string;
  codigo: string;
  fechaDeVencimiento: string | null;
  disponible: string;
}

/** Lo que hay de un artículo que se vende, en su unidad base; nunca lleva costos. */
export interface ArticuloDelMostradorDto {
  articuloId: string;
  unidad: string;
  disponible: string;
  /** Lo que ya se le restó por pérdidas de producción que esperan aprobación. */
  apartado?: string;
  manejaLotes: boolean;
  /** Su unidad es de peso o de volumen: se puede vender por monto. */
  porPesoOVolumen?: boolean;
  /** Solo de los artículos con lotes, y solo los que tienen existencia. */
  lotes: LoteDelMostradorDto[];
}

/** Por qué no se puede descargar desde esta caja. */
export type ProblemaDeDescarga = 'caja_sin_bodega' | 'usuario_sin_bodega_de_la_caja';

export interface ExistenciasDelMostradorDto {
  cajaId: string;
  /** Con `false` lo que descarga existencias no se ofrece y no hay nada más que mostrar. */
  controlaExistencias: boolean;
  /** La fecha de hoy de la empresa: contra ella se ve qué lote está vencido. */
  hoy: string;
  /** Con cuántos días de anticipación un lote está «por vencer». */
  diasDeAviso: number;
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  /** Con `autorizar`, un lote vencido puede salir con la autorización de otra persona (nunca para venta al público). */
  loteVencido: 'bloquear' | 'autorizar';
  problema: ProblemaDeDescarga | null;
  bodega: { id: string; nombre: string } | null;
  articulos: ArticuloDelMostradorDto[];
}
