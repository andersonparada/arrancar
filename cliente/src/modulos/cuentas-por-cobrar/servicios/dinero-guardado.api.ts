import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  ConteoDeDinero,
  ConteoGuardado,
  Pagina,
  SalidaDeDinero,
  SolicitudDeAjuste,
  SolicitudDeConteo,
  SolicitudDeSalida,
} from './tipos-de-dinero-guardado';

export type * from './tipos-de-dinero-guardado';

const SALIDAS = '/cuentas-por-cobrar/salidas-de-valores';
const CONTEOS = '/cuentas-por-cobrar/conteos-de-valores';
const AJUSTES = '/cuentas-por-cobrar/ajustes-de-conteo';

/** El dinero guardado: darle salida, contarlo y explicar la diferencia. */
export class ApiDineroGuardado {
  constructor(private readonly http: ClienteHttp) {}

  salidas(pagina: number, limite: number) {
    return this.http.obtener<Pagina<SalidaDeDinero>>(SALIDAS, { pagina, limite });
  }

  /** Los conceptos que admite un gasto. */
  conceptos() {
    return this.http.obtener<{ id: string; nombre: string }[]>(`${SALIDAS}/conceptos`);
  }

  darSalida(solicitud: SolicitudDeSalida) {
    return this.http.crear<SalidaDeDinero>(SALIDAS, solicitud);
  }

  anularSalida(id: string, motivo: string) {
    return this.http.crear<SalidaDeDinero>(`${SALIDAS}/${id}/anular`, { motivo });
  }

  conteos(pagina: number, limite: number) {
    return this.http.obtener<Pagina<ConteoDeDinero>>(CONTEOS, { pagina, limite });
  }

  contar(solicitud: SolicitudDeConteo) {
    return this.http.crear<ConteoGuardado>(CONTEOS, solicitud);
  }

  ajustar(conteoId: string, solicitud: SolicitudDeAjuste) {
    return this.http.crear<ConteoDeDinero>(`${CONTEOS}/${conteoId}/ajustes`, solicitud);
  }

  anularAjuste(id: string, motivo: string) {
    return this.http.crear<unknown>(`${AJUSTES}/${id}/anular`, { motivo });
  }
}

export const apiDineroGuardado = new ApiDineroGuardado(clienteHttp);
