import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type CausaDePerdida = 'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';

export interface ParaAnotar {
  hoy: string;
  recetas: { id: string; nombre: string; articuloNombre: string }[];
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
}

export interface PropuestaDeLote {
  recetaId: string;
  fecha: string;
  preparada: string;
  rendimiento: string;
  unidadNombre: string;
  preparacion: string | null;
  ingredientes: { renglonId: string; nombre: string; opciones: OpcionDeIngrediente[] }[];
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

export interface DatosDeLote {
  claveDeCaptura: string;
  recetaId: string;
  fecha: string;
  bodegaDeInsumosId: string;
  bodegaDeProductoId: string;
  cantidadPreparada: string;
  cantidadProducida: string;
  cantidadDanada: string;
  causaDelDanado: CausaDePerdida | null;
  manoDeObra: string | null;
  gastosIndirectos: string | null;
  codigoDeLote: string | null;
  venceEl: string | null;
  diferenciaConfirmada: boolean;
  notaDeDiferencia: string | null;
  consumos: ConsumoAnotado[];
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
}

export interface Lote extends LoteEnLista {
  bodegaDeInsumosNombre: string;
  bodegaDeProductoNombre: string;
  cantidadPreparada: string;
  loteCodigo: string | null;
  venceEl: string | null;
  notaDeDiferencia: string | null;
  motivoDeAnulacion: string | null;
  consumos: ConsumoDeLote[];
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
  };
}

export interface FiltrosDeLotes {
  estado: 'terminada' | 'anulada';
}

const RUTA = '/produccion/ordenes';

export class ApiLotes {
  constructor(private readonly http: ClienteHttp) {}

  paraAnotar() {
    return this.http.obtener<ParaAnotar>(`${RUTA}/para-anotar`);
  }

  /** Lo que debería salir de la bodega; sin `preparada`, para lo que alcanza la receta. */
  proponer(recetaId: string, fecha: string, preparada?: string) {
    return this.http.obtener<PropuestaDeLote>(`${RUTA}/propuesta`, { recetaId, fecha, preparada });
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
