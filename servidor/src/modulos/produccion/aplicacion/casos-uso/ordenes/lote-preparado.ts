import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Aprovechamiento } from '../../../dominio/aprovechamiento.js';
import type { CausaDePerdida, Consumo } from '../../../dominio/consumos.js';
import type { ClaseDeProducto, OrigenDelPrecio } from '../../../dominio/productos.js';
import type { SolicitudDeOrden, VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { PoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';
import type { Gastos } from './calcular-gastos.js';
import type { ConsumosMedidos } from './medir-consumos.js';
import type { RecetaDelLote } from './preparar-receta.js';

export interface PedidoDeLote {
  operador: Operador;
  solicitud: SolicitudDeOrden;
  vista: VistaDeOrdenes;
}

/** Algo que salió, como se anotó; las cantidades en diezmilésimas de `unidadId`. */
export interface ProductoPedido {
  articuloId: string;
  unidadId: string | null;
  clase: ClaseDeProducto;
  buena: bigint;
  danada: bigint;
  causa: CausaDePerdida | null;
  /** El vencimiento escrito y, sin él, los días de vida de la receta. */
  venceEl: string | null;
  diasDeVida: number | null;
}

export interface ProductoMedido extends ProductoPedido {
  unidadId: string;
  /** En diezmilésimas de la unidad base, y lo que pesa en libras si es de masa. */
  cantidadBase: bigint;
  libras: bigint | null;
  manejaLotes: boolean;
  manejaVencimiento: boolean;
}

export interface ProductoDelLote extends ProductoMedido {
  nombre: string;
  /** Millonésimas, por unidad base y sin IVA; nulo, como lo demás, con un solo producto. */
  precioUsado: bigint | null;
  origenDelPrecio: OrigenDelPrecio | null;
  /** Centavos. */
  valorDeReparto: number | null;
}

/** La solicitud ya con lo preparado, lo haya escrito la persona o lo haya calculado el servidor. */
export type SolicitudCompleta = SolicitudDeOrden & { cantidadPreparada: string };

export interface LotePreparado extends RecetaDelLote {
  solicitud: SolicitudCompleta;
  productos: ProductoDelLote[];
  consumos: Consumo[];
  gastos: Gastos;
  costoEsperado: string;
  codigoAutomatico: boolean;
}

export interface LoMedido {
  solicitud: SolicitudCompleta;
  medidos: ConsumosMedidos;
  productos: ProductoMedido[];
  politica: PoliticaDeProduccion;
}

/** Lo que cambia entre un lote de un producto y uno de varios. */
export interface FormaDelLote {
  /** Lo que salió; nada si se perdió todo. @throws LoteMalEscrito. */
  pedidos(): ProductoPedido[];
  /** Los artículos que se bloquean además de los ingredientes. */
  articulos(pedidos: readonly ProductoPedido[]): string[];
  /** Lo preparado, en la unidad de la receta. */
  completar(operador: Operador): Promise<SolicitudCompleta>;
  valorar(operador: Operador, productos: ProductoMedido[]): Promise<ProductoDelLote[]>;
  /** Si lo que salió se aparta de lo normal y nadie dijo qué pasó. */
  seAparta(lo: LoMedido): { rendimiento: boolean; aprovechamiento?: Aprovechamiento };
}
