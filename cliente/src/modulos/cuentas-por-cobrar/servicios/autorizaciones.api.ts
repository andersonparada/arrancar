import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Las acciones que el mostrador pide autorizar a otra persona. */
export type AccionAAutorizar = 'descuento' | 'anular_venta' | 'cobro_directo_sobre_tope' | 'vender_lote_vencido';

export interface SolicitudDeAutorizacion {
  cajaId: string;
  accion: AccionAAutorizar;
  usuario: string;
  contrasena: string;
  /** Nulo al sacar un lote vencido: esa autorización no lleva monto. */
  monto: string | null;
  /** sha-256 de `accion|cajaId|referencia|centavos`, el mismo que el servidor calcula al gastarla. */
  hashDeOperacion: string;
  delPasado?: boolean;
}

export interface AutorizacionConcedida {
  autorizacionId: string;
  autorizadaPor: string;
  autoaprobada: boolean;
  expiraEn: string;
}

export class ApiAutorizaciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Verifica el usuario y la contraseña de quien autoriza sin abrir su sesión; la autorización sirve una vez. */
  solicitar(solicitud: SolicitudDeAutorizacion) {
    return this.http.crear<AutorizacionConcedida>('/cuentas-por-cobrar/autorizaciones', solicitud);
  }
}

export const apiAutorizaciones = new ApiAutorizaciones(clienteHttp);
