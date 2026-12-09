/** Una recomendación que no impide guardar la aplicación (`diseno-cultivos.md` §5.10 y CU-P12). */
export interface AvisoDeAplicacion {
  codigo: 'carencia' | 'dosis_mayor_que_la_recomendada';
  mensaje: string;
}

/** Un insumo de la aplicación; el costo es nulo para quien no tiene `costos.ver`. */
export interface RenglonDeAplicacionDto {
  id: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  cantidad: string;
  cantidadOriginal: string;
  unidadOriginalId: string | null;
  movimientoId: string;
  costo: string | null;
  dosisPorHectarea: string | null;
  diasDeCarencia: number | null;
}

/** Una aplicación tal como se ve en pantalla. El dinero va como texto y es nulo para quien no tiene `costos.ver`. */
export interface AplicacionDto {
  id: string;
  anio: number;
  numero: number;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  laborId: string | null;
  parcelaId: string | null;
  parcelaCodigo: string | null;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  documentoDeInventarioId: string;
  rubroId: string;
  rubroNombre: string;
  costoTotal: string | null;
  aplicador: string | null;
  responsableTecnico: string | null;
  areaTratadaM2: string | null;
  carenciaHasta: string | null;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  renglones: RenglonDeAplicacionDto[];
  avisos: AvisoDeAplicacion[];
}

/** Un insumo de la solicitud: la cantidad en la unidad escrita (la base si no se indica). */
export interface SolicitudDeInsumo {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  unidadId: string | null;
}

/** Lo que se recibe para registrar una aplicación, ya validado en su forma. */
export interface SolicitudDeAplicacion {
  cicloId: string;
  /** La labor de fumigar de la que salen los insumos, si la hay. */
  laborId: string | null;
  parcelaId: string | null;
  fecha: string;
  bodegaId: string;
  /** Si no llega, el de la labor. */
  rubroId: string | null;
  aplicador: string | null;
  responsableTecnico: string | null;
  areaTratadaM2: string | null;
  observaciones: string | null;
  renglones: SolicitudDeInsumo[];
}

export interface FiltrosDeAplicaciones {
  cicloId?: string;
  localidadId?: string;
  bodegaId?: string;
  articuloId?: string;
  desde?: string;
  hasta?: string;
  incluirAnuladas?: boolean;
}

/** Quién mira: sin `costos.ver` no ve dinero. */
export interface VistaDeAplicaciones {
  verCostos: boolean;
}
