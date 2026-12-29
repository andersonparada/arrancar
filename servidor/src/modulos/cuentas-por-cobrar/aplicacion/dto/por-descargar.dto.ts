import type { MotivoDeVencido, TomaDeLote } from '../../dominio/lotes-vencidos.js';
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
  /** `receta`: salen sus ingredientes, no su artículo. */
  descarga: 'existencia' | 'receta';
  cantidad: string;
  total: string;
  clienteId: string | null;
  nombreDelCliente: string;
  vendidaPor: string;
  /** El lote que se eligió al vender o entregar; vacío si no se eligió. */
  lotesVendidos: TomaDeLote[];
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
  /** Lo que lleva la línea que se hace al momento, con lo que hay de cada cosa; nulo en las demás. */
  ingredientes: IngredientePorDescargarDto[] | null;
}

export interface IngredientePorDescargarDto {
  renglonId: string;
  articuloId: string;
  nombre: string;
  cantidad: string;
  unidad: string | null;
  disponible: string | null;
  /** Lo que la receta permite usar en su lugar, con lo que hay de cada cosa. */
  alternativas: AlternativaPorDescargarDto[];
}

export interface AlternativaPorDescargarDto {
  articuloId: string;
  nombre: string;
  unidad: string | null;
  disponible: string | null;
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
  /** De qué lotes sale y cuánto de cada uno; vacío si el artículo no maneja lotes. */
  lotes: TomaDeLote[];
  autorizacionDeLoteVencidoId: string | null;
  motivoDeLoteVencido: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto: string | null;
}

export interface ResultadoDeLineaDto {
  lineaId: string;
  descargada: boolean;
  /** El código y el mensaje de por qué no se descargó. */
  codigo: string | null;
  mensaje: string | null;
}
