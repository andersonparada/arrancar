import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { MotivoDeVencido } from '../composables/lotes-vencidos';
import type { LoteDelMostrador } from './mostrador.api';

export type EstadoPorDescargar = 'pendiente' | 'sin_descargar';

export interface LineaPorDescargar {
  lineaId: string;
  ventaId: string;
  numeroImpreso: string | null;
  fecha: string;
  /** La de la venta o la de entrega, la posterior: con ella sale del inventario. */
  fechaDeDescarga: string;
  cajaId: string;
  caja: string;
  productoId: string;
  descripcion: string;
  cantidad: string;
  dias: number;
  problema: 'caja_sin_bodega' | 'usuario_sin_bodega_de_la_caja' | null;
  bodega: { id: string; nombre: string } | null;
  unidad: string | null;
  disponible: string | null;
  manejaLotes: boolean;
  lotes: LoteDelMostrador[];
  total: string;
  clienteId: string | null;
  nombreDelCliente: string;
  vendidaPor: string;
  /** El lote que se eligió al vender o entregar; vacío si no se eligió. */
  lotesVendidos: { loteId: string; cantidad: string }[];
  /** Lo que lleva lo que se hace al momento, con lo que hay hoy; nulo en lo demás. */
  ingredientes?: IngredientePorDescargar[] | null;
}

export interface IngredientePorDescargar {
  renglonId: string;
  articuloId: string;
  nombre: string;
  cantidad: string;
  unidad: string | null;
  disponible: string | null;
  /** Los otros que la receta permite en su lugar; vacío si no hay. */
  alternativas: { articuloId: string; nombre: string; unidad: string | null; disponible: string | null }[];
}

export interface CambioDeIngrediente {
  renglonId: string;
  de: string;
  a: string;
}

export interface PorDescargar {
  hoy: string;
  loteVencido: 'bloquear' | 'autorizar';
  lineas: LineaPorDescargar[];
  hayMas: boolean;
}

export interface PedidoDeLinea {
  lineaId: string;
  /** De qué lotes sale y cuánto de cada uno; vacío si el artículo no maneja lotes. */
  lotes: { loteId: string; cantidad: string }[];
  autorizacionDeLoteVencidoId: string | null;
  motivoDeLoteVencido: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto: string | null;
}

export interface ResultadoDeLinea {
  lineaId: string;
  descargada: boolean;
  codigo: string | null;
  mensaje: string | null;
}

const RUTA = '/cuentas-por-cobrar/por-descargar';

export class ApiPorDescargar {
  constructor(private readonly http: ClienteHttp) {}

  listar(estado: EstadoPorDescargar) {
    return this.http.obtener<PorDescargar>(RUTA, { estado });
  }

  /** «Usar otro ingrediente», antes de descargar la línea. */
  cambiarIngrediente(lineaId: string, cambio: CambioDeIngrediente) {
    return this.http.crear<{ cambiada: true }>(`${RUTA}/${lineaId}/ingrediente`, cambio);
  }

  descargar(lineas: PedidoDeLinea[]) {
    return this.http.crear<ResultadoDeLinea[]>(RUTA, { lineas });
  }
}

export const apiPorDescargar = new ApiPorDescargar(clienteHttp);
