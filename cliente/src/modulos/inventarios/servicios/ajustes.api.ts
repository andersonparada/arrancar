import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type CausaDeFaltante = 'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';
export type CausaDeSobrante = 'sobrante' | 'error_de_registro';
export type CausaDeAjuste = CausaDeFaltante | CausaDeSobrante;
export type EstadoDeAjuste = 'por_aprobar' | 'aprobado' | 'rechazado' | 'anulado';

/** Una línea de un ajuste. Sin `costos.ver`, `costoTotal` llega en `null`. */
export interface LineaDeAjuste {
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
  observacion: string | null;
}

export type OrigenDeAjuste = 'manual' | 'conteo' | 'venta_anulada';

export interface Ajuste {
  id: string;
  numero: number;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  estado: EstadoDeAjuste;
  observaciones: string | null;
  aprobadoEn: string | null;
  origen: OrigenDeAjuste;
  aprobadoPorNombre: string | null;
  /** En una venta anulada: una sola persona anuló y autorizó. */
  autoaprobada: boolean;
  rechazadoEn: string | null;
  motivoDeRechazo: string | null;
  motivoDeAnulacion: string | null;
  /** El documento del kardex que generó al aprobarse. */
  documentoId: string | null;
  requiereFactura: boolean;
  /** Recomendaciones del servidor que no impidieron guardar. */
  avisos: string[];
  lineas: LineaDeAjuste[];
}

export interface FiltrosDeAjustes {
  estado?: EstadoDeAjuste;
  bodegaId?: string;
  desde?: string;
  hasta?: string;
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

  registrar(datos: DatosDeAjuste) {
    return this.http.crear<Ajuste>(RUTA, datos);
  }

  /** Aprobar mueve el inventario: crea el documento del ajuste. */
  aprobar(id: string) {
    return this.http.crear<Ajuste>(`${RUTA}/${id}/aprobar`);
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

  /** El acta que llega después de aprobar: número y archivo de un faltante que quedó sin soporte. */
  completarSoporte(linea: { ajusteId: string; lineaId: string; numero: string }, archivo: File) {
    const ruta = `${RUTA}/${linea.ajusteId}/lineas/${linea.lineaId}/soporte-posterior`;
    return this.http.subir<Ajuste>(ruta, archivo, { soporteNumero: linea.numero });
  }

  abrirSoporte(ajusteId: string, lineaId: string) {
    return this.http.descargar(`${RUTA}/${ajusteId}/lineas/${lineaId}/soporte`);
  }
}

export const apiAjustes = new ApiAjustes(clienteHttp);
