import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  DepositoConRecibos,
  DepositoDeEfectivo,
  EfectivoSinDepositar,
  PaginaDeDepositos,
  SolicitudDeCorreccionDeDeposito,
  SolicitudDeDeposito,
} from './tipos-de-depositos';

export type * from './tipos-de-depositos';

const RUTA = '/cuentas-por-cobrar/depositos-de-efectivo';

/** Depositar el efectivo cobrado directo: lo pendiente, los depósitos hechos y su anulación. */
export class ApiDepositosDeEfectivo {
  constructor(private readonly http: ClienteHttp) {}

  /** El efectivo cobrado directo que aún no se deposita, con su antigüedad. */
  pendientes() {
    return this.http.obtener<EfectivoSinDepositar>(`${RUTA}/pendientes`);
  }

  /** Lo más que se puede depositar sin recibo con esa fecha; es un solo número, sin desglose. */
  tope(fecha?: string) {
    return this.http.obtener<{ montoSinRecibo: string }>(`${RUTA}/tope`, fecha ? { fecha } : {});
  }

  corregir(id: string, solicitud: SolicitudDeCorreccionDeDeposito) {
    return this.http.crear<DepositoDeEfectivo>(`${RUTA}/${id}/corregir`, solicitud);
  }

  /** El tope al corregir, como si el depósito anterior ya estuviera revertido. */
  topeDeCorreccion(id: string, fecha?: string) {
    return this.http.obtener<{ montoSinRecibo: string }>(`${RUTA}/${id}/tope-de-correccion`, fecha ? { fecha } : {});
  }

  listar(pagina: number, limite: number) {
    return this.http.obtener<PaginaDeDepositos>(RUTA, { pagina, limite });
  }

  /** El depósito con los recibos que cubrió. */
  obtener(id: string) {
    return this.http.obtener<DepositoConRecibos>(`${RUTA}/${id}`);
  }

  depositar(solicitud: SolicitudDeDeposito) {
    return this.http.crear<DepositoDeEfectivo>(RUTA, solicitud);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<DepositoConRecibos>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiDepositosDeEfectivo = new ApiDepositosDeEfectivo(clienteHttp);
