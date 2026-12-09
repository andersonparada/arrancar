import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AplicacionDeNota, SaldosDelCliente, SolicitudDeAplicacion } from './tipos-de-aplicaciones';

export type * from './tipos-de-aplicaciones';

const RUTA = '/cuentas-por-cobrar';

export class ApiAplicaciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Las notas con saldo libre y las facturas que aún se deben del cliente, a hoy. */
  saldos(clienteId: string) {
    return this.http.obtener<SaldosDelCliente>(`${RUTA}/clientes/${clienteId}/saldos`);
  }

  /** Las aplicaciones vigentes de un documento (las que hizo una nota). */
  aplicacionesDe(documentoId: string) {
    return this.http.obtener<AplicacionDeNota[]>(`${RUTA}/documentos/${documentoId}/aplicaciones`);
  }

  aplicar(abonoId: string, solicitud: SolicitudDeAplicacion) {
    return this.http.crear<unknown>(`${RUTA}/abonos/${abonoId}/aplicar`, solicitud);
  }

  quitar(aplicacionId: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/aplicaciones-de-abonos/${aplicacionId}/quitar`, { motivo });
  }
}

export const apiAplicaciones = new ApiAplicaciones(clienteHttp);
