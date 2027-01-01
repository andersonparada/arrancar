import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type Rinde = 'un_producto' | 'varios';
export type ClaseDeProducto = 'principal' | 'subproducto';

export type CausaDePerdida = 'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';

export interface ParaAnotar {
  hoy: string;
  recetas: { id: string; nombre: string; articuloNombre: string; rinde: Rinde }[];
  bodegas: { id: string; nombre: string }[];
  ultima: { recetaId: string; bodegaDeInsumosId: string; bodegaDeProductoId: string } | null;
}

export interface OpcionDeIngrediente {
  articuloId: string;
  articuloNombre: string;
  cantidad: string;
  unidadId: string;
  unidadNombre: string;
  principal: boolean;
  librasPorUnidad?: string | null;
  litrosPorUnidad?: string | null;
}

/** Algo que suele salir de una receta que da varios productos. */
export interface ProductoPropuesto {
  articuloId: string;
  articuloNombre: string;
  unidadId: string;
  unidadNombre: string;
  clase: ClaseDeProducto;
  llevaVencimiento: boolean;
  venceEl: string | null;
  librasPorUnidad?: string | null;
  litrosPorUnidad?: string | null;
}

/** Algo que no está en la receta y se puede anotar como salido. */
export type OtroArticulo = Omit<ProductoPropuesto, 'clase' | 'venceEl'>;

export interface PropuestaDeLote {
  recetaId: string;
  fecha: string;
  preparada: string;
  rendimiento: string;
  unidadNombre: string;
  preparacion: string | null;
  rinde?: Rinde;
  ingredientes: { renglonId: string; nombre: string; esBase?: boolean; opciones: OpcionDeIngrediente[] }[];
  productos?: ProductoPropuesto[];
  enBodega?: { articuloId: string; cantidad: string }[];
  otrosArticulos?: OtroArticulo[];
  gastos: { manoDeObra: string; gastosIndirectos: string } | null;
  pideCodigoDeLote: boolean;
  llevaVencimiento: boolean;
  venceEl: string | null;
}

export interface ConsumoAnotado {
  renglonId: string | null;
  articuloId: string;
  unidadId: string;
  usada: string;
  perdida: string;
  causa: CausaDePerdida | null;
  diferenciaConfirmada: boolean;
  nota: string | null;
}

export interface ProductoAnotado {
  articuloId: string;
  unidadId: string;
  clase: ClaseDeProducto | null;
  cantidadBuena: string;
  cantidadDanada: string;
  causaDelDanado: CausaDePerdida | null;
  venceEl: string | null;
}

export interface DatosDeLote {
  claveDeCaptura: string;
  recetaId: string;
  fecha: string;
  bodegaDeInsumosId: string;
  bodegaDeProductoId: string;
  cantidadPreparada: string | null;
  cantidadProducida: string | null;
  cantidadDanada: string;
  causaDelDanado: CausaDePerdida | null;
  manoDeObra: string | null;
  gastosIndirectos: string | null;
  codigoDeLote: string | null;
  venceEl: string | null;
  diferenciaConfirmada: boolean;
  notaDeDiferencia: string | null;
  consumos: ConsumoAnotado[];
  productos?: ProductoAnotado[];
}

export interface LoteEnLista {
  id: string;
  anio: number;
  numero: number;
  fecha: string;
  estado: 'abierta' | 'terminada' | 'anulada';
  recetaNombre: string;
  articuloNombre: string;
  unidadNombre: string;
  cantidadProducida: string;
  cantidadDanada: string;
  rinde?: Rinde;
  cantidadPreparada?: string;
}

export interface ProductoDeLote {
  articuloId: string;
  articuloNombre: string;
  unidadNombre: string;
  unidadBaseNombre: string;
  clase: ClaseDeProducto;
  cantidadBuena: string;
  cantidadDanada: string;
  cantidadEnBase: string;
  loteCodigo: string | null;
  venceEl: string | null;
  costo?: string;
  costoPorUnidad?: string;
  precioUsado?: string | null;
}

export interface ConsumoDeLote {
  renglonId: string | null;
  articuloId: string;
  articuloNombre: string;
  loteCodigo: string | null;
  unidadNombre: string;
  cantidadEsperada: string;
  cantidadUsada: string;
  cantidadPerdida: string;
  nota: string | null;
  costo?: string;
  esBase?: boolean;
}

export interface Lote extends LoteEnLista {
  recetaId: string;
  bodegaDeInsumosNombre: string;
  bodegaDeProductoNombre: string;
  cantidadPreparada: string;
  loteCodigo: string | null;
  venceEl: string | null;
  notaDeDiferencia: string | null;
  motivoDeAnulacion: string | null;
  consumos: ConsumoDeLote[];
  productos?: ProductoDeLote[];
  pesos?: { entraron: string; salieron: string } | null;
  perdidas: { ajusteId: string; numero: number; estado: 'por_aprobar' | 'aprobado' | 'rechazado' | 'anulado' }[];
  perdidaRechazada: boolean;
  costos?: {
    manoDeObra: string;
    gastosIndirectos: string;
    costoDeInsumos: string;
    costoTotal: string;
    costoEsperado: string;
    costoPorUnidad: string | null;
    cambiosPuestosAlDia?: string;
    costoActual?: string;
    costoActualPorUnidad?: string | null;
    porPonerAlDia?: string;
    sobrantesValenMasQueElLote?: boolean;
  };
}

export interface FiltrosDeLotes {
  estado: 'terminada' | 'anulada';
}

const RUTA = '/produccion/ordenes';

export interface PedidoExtra {
  preparada?: string | undefined;
  bodega?: string | undefined;
}

export class ApiLotes {
  constructor(private readonly http: ClienteHttp) {}

  paraAnotar() {
    return this.http.obtener<ParaAnotar>(`${RUTA}/para-anotar`);
  }

  /** Lo que debería salir de la bodega; sin `preparada`, para lo que alcanza la receta. */
  proponer(recetaId: string, fecha: string, { preparada, bodega }: PedidoExtra = {}) {
    const consulta = { recetaId, fecha, preparada, bodegaDeInsumosId: bodega };
    return this.http.obtener<PropuestaDeLote>(`${RUTA}/propuesta`, consulta);
  }

  anotar(datos: DatosDeLote) {
    return this.http.crear<{ orden: Lote; avisos: string[] }>(RUTA, datos);
  }

  listar({ estado }: FiltrosDeLotes) {
    return this.http.obtener<LoteEnLista[]>(RUTA, { estado });
  }

  obtener(id: string) {
    return this.http.obtener<Lote>(`${RUTA}/${id}`);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<{ orden: Lote; avisos: string[] }>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiLotes = new ApiLotes(clienteHttp);
