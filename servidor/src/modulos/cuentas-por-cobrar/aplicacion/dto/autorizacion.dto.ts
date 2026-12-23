import type { OperacionConVencidos } from './lotes-vencidos.dto.js';
import type { AccionSolicitable } from '../../dominio/acciones-autorizables.js';

/** Lo que escribe quien pide la autorización de otra persona: la operación y las credenciales de esa persona. */
export interface SolicitudDeAutorizacion {
  cajaId: string;
  accion: AccionSolicitable;
  usuario: string;
  contrasena: string;
  monto: string | null;
  /** sha-256 de la operación (64 caracteres hexadecimales); lo calcula cada operación. */
  hashDeOperacion: string | null;
  /** Solo para `aceptar_turno`: con él y la caja el servidor calcula el hash. */
  fondoInicial: string | null;
  /**
   * Solo para `anular_venta`: la venta es de un turno cerrado o de un día anterior, y quien autoriza necesita
   * `ventas.anular-turno-cerrado`. Quien anula lo revisa de nuevo al gastar la autorización.
   */
  delPasado?: boolean;
  /** Solo para `vender_lote_vencido`: lo que se quiere sacar; con ello el servidor calcula la huella y el monto. */
  vencidos?: OperacionConVencidos;
}

export interface AutorizacionConcedidaDto {
  autorizacionId: string;
  autorizadaPor: string;
  autoaprobada: boolean;
  /** ISO 8601; pasado este instante ya no sirve. */
  expiraEn: string;
}
