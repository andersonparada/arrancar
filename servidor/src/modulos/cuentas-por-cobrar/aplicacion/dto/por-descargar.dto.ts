import type { LoteDelMostradorDto, ProblemaDeDescarga } from './existencias-del-mostrador.dto.js';

export const ESTADOS_POR_DESCARGAR = ['pendiente', 'sin_descargar'] as const;
/** `sin_descargar`: lo que estaba por descargar en una venta que se anuló (pasó a `no_aplica`). */
export type EstadoPorDescargar = (typeof ESTADOS_POR_DESCARGAR)[number];

/** Una línea vendida sin existencia, tal como se lee de la venta. */
export interface LineaPorDescargar {
  lineaId: string;
  ventaId: string;
  numeroImpreso: string | null;
  fecha: string;
  /** La de la venta o, si se entregó después, la de la entrega: con esa sale del kardex. */
  fechaDeDescarga: string;
  cajaId: string;
  caja: string;
  bodegaId: string | null;
  productoId: string;
  descripcion: string;
  articuloId: string;
  cantidad: string;
}

export interface LineaPorDescargarDto extends LineaPorDescargar {
  /** Antigüedad en días desde la fecha con que debe salir. */
  dias: number;
  /** Por qué no se puede descargar desde esa caja; nulo si se puede. */
  problema: ProblemaDeDescarga | null;
  bodega: { id: string; nombre: string } | null;
  unidad: string | null;
  /** Lo que hay hoy en la bodega de la caja, en la unidad base; nunca lleva costos. */
  disponible: string | null;
  manejaLotes: boolean;
  lotes: LoteDelMostradorDto[];
}

export interface PorDescargarDto {
  hoy: string;
  loteVencido: 'bloquear' | 'autorizar';
  /** Las más antiguas primero; `hayMas` avisa que la lista se cortó. */
  lineas: LineaPorDescargarDto[];
  hayMas: boolean;
}

export interface PedidoDeLineaPorDescargar {
  lineaId: string;
  loteId: string | null;
  autorizacionDeLoteVencidoId: string | null;
  motivoDeLoteVencido: string | null;
}

export interface ResultadoDeLineaDto {
  lineaId: string;
  descargada: boolean;
  /** El código y el mensaje de por qué no se descargó. */
  codigo: string | null;
  mensaje: string | null;
}
