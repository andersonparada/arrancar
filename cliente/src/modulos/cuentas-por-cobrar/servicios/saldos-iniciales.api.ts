import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { CargoParaCobrar, CobroConDetalle } from './tipos-de-cobros';
import type { OrigenDeDocumento } from './tipos';
import type {
  ConsultaDeSaldosIniciales,
  CuadreDeSaldosIniciales,
  PaginaDeSaldosIniciales,
  SaldoInicial,
  SolicitudDeApertura,
  SolicitudDeSaldoInicial,
} from './tipos-de-saldos-iniciales';

export type * from './tipos-de-saldos-iniciales';

const RUTA = '/cuentas-por-cobrar/saldos-iniciales';

/** Un cargo como lo lista el servidor, con de dónde vino. */
export type CargoConOrigen = CargoParaCobrar & { origen: OrigenDeDocumento };

/** La carga inicial de la cartera: saldos iniciales, su cuadre, su Excel y la cuenta de apertura. */
export class ApiSaldosIniciales {
  constructor(private readonly http: ClienteHttp) {}

  listar(consulta: ConsultaDeSaldosIniciales) {
    return this.http.obtener<PaginaDeSaldosIniciales>(RUTA, { ...consulta });
  }

  cuadre() {
    return this.http.obtener<CuadreDeSaldosIniciales>(`${RUTA}/cuadre`);
  }

  crear(solicitud: SolicitudDeSaldoInicial) {
    return this.http.crear<SaldoInicial>(RUTA, solicitud);
  }

  /** El saldo corregido queda con otro id: la base no deja cambiar el anterior. */
  corregir(id: string, solicitud: SolicitudDeSaldoInicial) {
    return this.http.reemplazar<SaldoInicial>(`${RUTA}/${id}`, solicitud);
  }

  eliminar(id: string, motivo: string) {
    return this.http.eliminar(`${RUTA}/${id}`, { motivo });
  }

  aplicarAApertura(solicitud: SolicitudDeApertura) {
    return this.http.crear<CobroConDetalle>('/cuentas-por-cobrar/cobros/apertura', solicitud);
  }

  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }
}

export const apiSaldosIniciales = new ApiSaldosIniciales(clienteHttp);
