import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { ReciboDeCobro } from './tipos-de-cobros';
import type {
  AnulacionDeRecibo,
  ClienteDeCaja,
  DatosParaAnularRecibo,
  DeudaDelCliente,
  OpcionesDePagoEnCaja,
  PagoEnCaja,
  SolicitudDePago,
} from './tipos-de-pagos-en-caja';

export type * from './tipos-de-pagos-en-caja';

const RUTA = '/cuentas-por-cobrar/pagos';

/** El pago que el cajero recibe en su turno: a quién, qué debe, registrarlo y sus recibos. */
export class ApiPagosEnCaja {
  constructor(private readonly http: ClienteHttp) {}

  opciones() {
    return this.http.obtener<OpcionesDePagoEnCaja>(`${RUTA}/opciones`);
  }

  buscarClientes(buscar: string) {
    return this.http.obtener<ClienteDeCaja[]>(`${RUTA}/clientes`, { buscar });
  }

  deuda(clienteId: string) {
    return this.http.obtener<DeudaDelCliente>(`${RUTA}/clientes/${clienteId}/cargos`);
  }

  registrar(solicitud: SolicitudDePago & { claveDeIdempotencia: string }) {
    return this.http.crear<PagoEnCaja>(RUTA, solicitud);
  }

  delTurno(turnoId: string) {
    return this.http.obtener<ReciboDeCobro[]>(RUTA, { turnoId });
  }

  datosParaAnular(cobroId: string) {
    return this.http.obtener<DatosParaAnularRecibo>(`${RUTA}/${cobroId}/anulacion`);
  }

  anular(cobroId: string, datos: AnulacionDeRecibo) {
    return this.http.crear<void>(`${RUTA}/${cobroId}/anular`, datos);
  }

  recibos(cobroId: string) {
    return this.http.obtener<ReciboDeCobro[]>(`${RUTA}/${cobroId}/recibos`);
  }
}

export const apiPagosEnCaja = new ApiPagosEnCaja(clienteHttp);
