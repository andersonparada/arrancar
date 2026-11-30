import type { AvisoDeBancos } from '../../../core/contratos/bancos.contratos.js';
import type { EstadoDeSolicitud } from '../../dominio/solicitud.js';
import type { SolicitudDto } from './solicitud.dto.js';

/** Quien aprobó una solicitud y cuándo. */
export interface AprobacionDto {
  usuarioId: string;
  usuarioNombre: string;
  aprobadaEn: string;
}

/** Lo que la ficha y la bandeja muestran de una solicitud: sus nombres y su historia, sin hacer más consultas. */
export interface SolicitudDetalladaDto extends SolicitudDto {
  solicitadaPor: string;
  solicitadaPorNombre: string;
  /** Cuándo se pidió. */
  solicitadaEn: string;
  cuentaBancariaNombre: string;
  cuentaDestinoNombre: string | null;
  conceptoNombre: string | null;
  resueltaPorNombre: string | null;
  aprobaciones: AprobacionDto[];
  /** El movimiento (o la transferencia) que nació de aprobarla ya se anuló: la ficha dice «Movimiento anulado». */
  movimientoAnulado: boolean;
}

/** Lo que cada usuario puede hacer con la solicitud (el servidor valida de nuevo al hacerlo). */
export interface AccionesDeSolicitud {
  puedeAprobar: boolean;
  puedeRechazar: boolean;
  puedeCancelar: boolean;
  puedeRegistrarReferencia: boolean;
}

export type SolicitudConAccionesDto = SolicitudDetalladaDto & AccionesDeSolicitud;

/** La respuesta de solicitar: la solicitud y los avisos que no bloquean (A-9). */
export type SolicitudSolicitadaDto = SolicitudDto & { avisos: AvisoDeBancos[] };

/** Qué solicitudes listar; lo que falte no filtra. */
export interface FiltroDeSolicitudes {
  estado?: EstadoDeSolicitud;
  tipo?: SolicitudDto['tipo'];
  cuentaBancariaId?: string;
  desde?: string;
  hasta?: string;
  /** Solo las que pidió el usuario del operador. */
  soloMias?: boolean;
  /** Solo las aprobadas (notas y transferencias) a las que aún falta la referencia del banco. */
  sinReferencia?: boolean;
}

/** Una página de la bandeja, con las acciones de cada solicitud según quien la mira. */
export interface PaginaDeSolicitudesDto {
  solicitudes: SolicitudConAccionesDto[];
  total: number;
  pagina: number;
  porPagina: number;
  /** «N transferencias o notas aprobadas hace más de X días sin referencia del banco» (A-4). */
  avisos: AvisoDeBancos[];
}

/** El reporte «Solicitudes de pago»: cada solicitud con sus tiempos y, por estado, cuántas y cuánto. */
export interface ReporteDeSolicitudesDto {
  filas: FilaDelReporteDeSolicitudes[];
  totales: { estado: EstadoDeSolicitud; cantidad: number; monto: string }[];
}

export interface FilaDelReporteDeSolicitudes {
  numero: number;
  anioDeNumero: number;
  tipo: SolicitudDto['tipo'];
  estado: EstadoDeSolicitud;
  fecha: string;
  cuentaBancariaNombre: string;
  cuentaDestinoNombre: string | null;
  beneficiario: string | null;
  monto: string;
  solicitadaPorNombre: string;
  solicitadaEn: string;
  aprobadores: string[];
  resueltaPorNombre: string | null;
  resueltaEn: string | null;
  /** Horas entre pedirla y resolverla; nulo si sigue pendiente. */
  horasParaResolver: number | null;
  motivo: string | null;
}
