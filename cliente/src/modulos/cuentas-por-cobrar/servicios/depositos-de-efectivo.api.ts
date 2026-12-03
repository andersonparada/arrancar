import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  DepositoDeEfectivo,
  EfectivoSinDepositar,
  PaginaDeDepositos,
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

  listar(pagina: number, limite: number) {
    return this.http.obtener<PaginaDeDepositos>(RUTA, { pagina, limite });
  }

  depositar(solicitud: SolicitudDeDeposito) {
    return this.http.crear<DepositoDeEfectivo>(RUTA, solicitud);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<DepositoDeEfectivo>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiDepositosDeEfectivo = new ApiDepositosDeEfectivo(clienteHttp);
