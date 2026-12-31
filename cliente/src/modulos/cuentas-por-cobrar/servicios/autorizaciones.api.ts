import type { DevolucionPedida, MercaderiaDeAnulacion } from './ventas.api';
import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { CausaDeAnulacionDeFactura } from './tipos-de-venta-con-factura';
import type { OperacionConVencidos } from './lotes-vencidos.api';

/** Las acciones que el mostrador pide autorizar a otra persona. */
export type AccionAAutorizar =
  | 'descuento'
  | 'anular_venta'
  | 'anular_recibo'
  | 'exceder_limite'
  | 'aceptar_devolucion'
  | 'cobro_directo_sobre_tope'
  | 'vender_lote_vencido'
  | 'cerrar_sin_factura';

/** Las que autorizan un monto; el lote vencido tiene su propia ventana. */
export type AccionConMonto = Exclude<AccionAAutorizar, 'vender_lote_vencido'>;

export interface SolicitudDeAutorizacion {
  cajaId: string;
  accion: AccionAAutorizar;
  usuario: string;
  contrasena: string;
  /** Nulo al sacar un lote vencido: el monto lo calcula el servidor. */
  monto: string | null;
  /** sha-256 de `accion|cajaId|referencia|centavos`, el mismo que el servidor calcula al gastarla. */
  hashDeOperacion?: string;
  delPasado?: boolean;
  /** Solo al anular una venta sin caja: el servidor calcula la huella, el monto y la acción. */
  anulacionDeVenta?: {
    ventaId: string;
    motivo: string;
    mercaderia: MercaderiaDeAnulacion | null;
    devolucion: DevolucionPedida;
    /** Solo en la venta con factura. */
    causa?: CausaDeAnulacionDeFactura;
    fechaDeAnulacionSat?: string | null;
  };
  /** Solo para un lote vencido: lo que se quiere sacar. */
  vencidos?: OperacionConVencidos;
}

export interface AutorizacionConcedida {
  autorizacionId: string;
  autorizadaPor: string;
  autoaprobada: boolean;
  expiraEn: string;
}

/** En cuál de los casos está quien pide, con el texto que escribe el servidor. */
export interface QuienAutoriza {
  caso: 'sola' | 'otra' | 'bloqueada' | 'nadie';
  texto: string;
}

export class ApiAutorizaciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Solo para las acciones que admiten autoaprobación. */
  quienAutoriza(cajaId: string, accion: string) {
    return this.http.obtener<QuienAutoriza>('/cuentas-por-cobrar/autorizaciones/quien', { cajaId, accion });
  }

  /** Verifica el usuario y la contraseña de quien autoriza sin abrir su sesión; la autorización sirve una vez. */
  solicitar(solicitud: SolicitudDeAutorizacion) {
    return this.http.crear<AutorizacionConcedida>('/cuentas-por-cobrar/autorizaciones', solicitud);
  }
}

export const apiAutorizaciones = new ApiAutorizaciones(clienteHttp);
