import type { SolicitudDeDevolucionDeVenta } from './devolucion-de-venta.dto.js';
import type { CausaDeAnulacionDeFactura } from '../../dominio/anulacion-de-venta-con-factura.js';
import type { PeticionDeCorreccion } from '../apoyo/depositos-de-efectivo/preparar-correccion.js';
import type { MercaderiaDeAnulacion } from '../../dominio/descarga-de-venta.js';
import type { DevolucionPedida } from '../../dominio/devolucion-de-venta-directa.js';
import type { PeticionDeDevolucion } from '../apoyo/devoluciones/revision-de-devolucion.js';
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
  /** Solo para `devolver_venta`: lo que se quiere devolver; el servidor calcula la huella y el monto. */
  devolucionDeVenta?: SolicitudDeDevolucionDeVenta;
  /** La venta que se rebaja sin devolver; el monto va en `monto`. */
  rebajaDeVenta?: { ventaId: string };
  /**
   * Solo para devolver un saldo a favor: la devolución tal como se va a registrar. El servidor calcula la huella y el
   * monto, y los permisos que debe tener quien autoriza.
   */
  devolucion?: PeticionDeDevolucion | undefined;
  /** Solo al anular una venta sin caja: la anulación tal como se va a hacer; el servidor saca huella, monto y acción. */
  anulacionDeVenta?: AnulacionDeVentaPorAutorizar | undefined;
  /** Solo para `corregir_deposito`: la corrección tal como se va a hacer; el servidor saca huella y monto. */
  correccionDeDeposito?: (PeticionDeCorreccion & { depositoId: string }) | undefined;
  /** Solo para un cobro directo de «Cobrar»: el cobro tal como se va a registrar; el servidor saca huella y monto. */
  cobroDirecto?: CobroDirectoPorAutorizar | undefined;
}

export interface AnulacionDeVentaPorAutorizar {
  ventaId: string;
  motivo: string;
  mercaderia: MercaderiaDeAnulacion | null;
  devolucion: DevolucionPedida | null;
  /** La de una venta con factura: quien autoriza la ve y queda en la huella. */
  causa?: CausaDeAnulacionDeFactura | null | undefined;
  fechaDeAnulacionSat?: string | null | undefined;
}

export interface CobroDirectoPorAutorizar {
  clienteId: string;
  monto: string;
  medio: string;
  fecha?: string | undefined;
  referencia?: string | undefined;
  bancoDelCheque?: string | undefined;
  documentos: Array<{ cargoId: string; monto: string }>;
}

export interface AutorizacionConcedidaDto {
  autorizacionId: string;
  autorizadaPor: string;
  autoaprobada: boolean;
  /** ISO 8601; pasado este instante ya no sirve. */
  expiraEn: string;
}
