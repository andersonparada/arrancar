import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { SoporteYFacturaDeAjuste, SoporteYFacturaDeLinea } from './soporte-de-ajuste.api';

export type CausaDeFaltante = 'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';
export type CausaDeSobrante = 'sobrante' | 'error_de_registro';
/** La merma normal la separa el sistema al cerrar un conteo: no se elige. */
export type CausaDeAjuste = CausaDeFaltante | CausaDeSobrante | 'merma_normal';
export type EstadoDeAjuste = 'por_aprobar' | 'aprobado' | 'rechazado' | 'anulado';

/** Una línea de un ajuste. Sin `costos.ver`, `costoTotal` llega en `null`. */
export interface LineaDeAjuste extends SoporteYFacturaDeLinea {
  id: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  /** Con signo y 4 decimales, en la unidad base: negativa es faltante. */
  cantidad: string;
  unidadBaseNombre: string;
  causa: CausaDeAjuste;
  /** La salida que corrige un error de registro. */
  movimientoDeOrigenId: string | null;
  soporteNumero: string | null;
  tieneArchivo: boolean;
  /** Si el faltante tiene soporte (lo dice el servidor); `null` en un sobrante. */
  conSoporte: boolean | null;
  costoTotal: string | null;
  requiereFactura: boolean;
  /** Merma normal de un perecedero; con soporte, ya hay acta. */
  ivaPorConfirmar?: boolean;
  observacion: string | null;
}

/** Con qué se separó la merma normal de un artículo. */
export interface CalculoDeMerma {
  articuloId: string;
  articuloNombre: string;
  unidadNombre: string;
  porcentaje: string;
  conteoAnterior: { numero: number; fecha: string } | null;
  vendido: string;
  falto: string;
  tope: string;
  sinMermaPor:
    | 'sin_conteo_anterior'
    | 'falta_dictamen'
    | 'margen_vencido'
    | 'margen_anulado'
    | 'ajuste_pendiente'
    | 'sin_ventas'
    | null;
  /** El dictamen o porcentaje de control usado, y hasta cuándo valía. */
  respaldo: 'dictamen' | 'control';
  valeHasta: string;
}

export type OrigenDeAjuste = 'manual' | 'conteo' | 'venta_anulada' | 'produccion';

export interface Ajuste extends SoporteYFacturaDeAjuste {
  id: string;
  numero: number;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  /** `conteo`: nació de un inventario físico y sus faltantes se reclasifican antes de aprobar. */
  origen: OrigenDeAjuste;
  estado: EstadoDeAjuste;
  observaciones: string | null;
  aprobadoEn: string | null;
  aprobadoPorNombre: string | null;
  /** En una venta anulada: una sola persona anuló y autorizó. */
  autoaprobada: boolean;
  /** La aprobó el dueño nombrado que la había registrado. */
  aprobadoPorElDueno: boolean;
  rechazadoEn: string | null;
  motivoDeRechazo: string | null;
  motivoDeAnulacion: string | null;
  /** El documento del kardex que generó al aprobarse. */
  documentoId: string | null;
  requiereFactura: boolean;
  /** Recomendaciones del servidor que no impidieron guardar. */
  avisos: string[];
  mermas?: CalculoDeMerma[];
  lineas: LineaDeAjuste[];
}

export interface FiltrosDeAjustes {
  estado?: EstadoDeAjuste;
  bodegaId?: string;
  desde?: string;
  hasta?: string;
  /** Solo los que tienen algún faltante pendiente de factura. */
  factura?: 'pendiente';
}

/** Una línea que se manda: la cantidad va con signo y en la unidad escrita (la base si no se indica). */
export interface LineaDeAjusteSolicitada {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  unidadId: string | null;
  causa: CausaDeAjuste;
  movimientoDeOrigenId: string | null;
  soporteNumero: string | null;
  /** Solo en un sobrante sin entradas de referencia. */
  costoTotal: string | null;
  observacion: string | null;
}

export interface DatosDeAjuste {
  fecha: string;
  bodegaId: string;
  observaciones: string | null;
  lineas: LineaDeAjusteSolicitada[];
}

const RUTA = '/inventarios/ajustes';

export class ApiAjustes {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeAjustes = {}) {
    return this.http.obtener<Ajuste[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<Ajuste>(`${RUTA}/${id}`);
  }

  /** Si el artículo ya tiene con qué valorar un sobrante de esa fecha: entonces no se pide su costo. */
  referenciaDeCosto(articuloId: string, fecha: string) {
    return this.http.obtener<{ hayReferencia: boolean }>(`${RUTA}/costo-de-referencia`, { articuloId, fecha });
  }

  registrar(datos: DatosDeAjuste) {
    return this.http.crear<Ajuste>(RUTA, datos);
  }

  /** Aprobar mueve el inventario: crea el documento del ajuste. */
  aprobar(id: string, motivo?: string) {
    return this.http.crear<Ajuste>(`${RUTA}/${id}/aprobar`, motivo ? { motivo } : undefined);
  }

  /** Baja la merma a lo que hoy se permite; el resto queda como faltante. */
  recalcularMerma(id: string) {
    return this.http.crear<Ajuste>(`${RUTA}/${id}/recalcular-merma`);
  }

  rechazar(id: string, motivo: string) {
    return this.http.crear<Ajuste>(`${RUTA}/${id}/rechazar`, { motivo });
  }

  /** Anula un ajuste aprobado y su documento; el mes debe estar abierto. */
  anular(id: string, motivo: string) {
    return this.http.crear<Ajuste>(`${RUTA}/${id}/anular`, { motivo });
  }

  /** Sube el acta o la denuncia de una línea (PDF o foto); solo mientras el ajuste espera su aprobación. */
  subirSoporte(ajusteId: string, lineaId: string, archivo: File) {
    return this.http.subir<Ajuste>(`${RUTA}/${ajusteId}/lineas/${lineaId}/soporte`, archivo);
  }

  abrirSoporte(ajusteId: string, lineaId: string) {
    return this.http.descargar(`${RUTA}/${ajusteId}/lineas/${lineaId}/soporte`);
  }
}

export const apiAjustes = new ApiAjustes(clienteHttp);
