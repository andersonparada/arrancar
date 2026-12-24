import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  Autorizacion,
  DatosDeResolucion,
  DetalleDeAutorizacion,
  EstadoDeAutorizacion,
  Resolucion,
  ResumenDeResoluciones,
} from './embargos.tipos';

export type * from './embargos.tipos';

const DE_LA_ORDEN = '/planilla/descuentos';
const BANDEJA = '/planilla/autorizaciones-de-embargos';

/** Las resoluciones del juzgado, las devoluciones y la bandeja de autorizaciones de los embargos. */
export class ApiEmbargos {
  constructor(private readonly http: ClienteHttp) {}

  resoluciones(descuentoId: string) {
    return this.http.obtener<ResumenDeResoluciones>(`${DE_LA_ORDEN}/${descuentoId}/resoluciones`);
  }

  registrarResolucion(descuentoId: string, datos: DatosDeResolucion) {
    return this.http.crear<Resolucion>(`${DE_LA_ORDEN}/${descuentoId}/resoluciones`, datos);
  }

  anularResolucion(resolucionId: string, motivo: string) {
    return this.http.crear<void>(`/planilla/resoluciones-de-embargos/${resolucionId}/anular`, { motivo });
  }

  solicitarDevolucion(descuentoId: string, datos: { resolucionId: string; monto: string; motivo: string }) {
    return this.http.crear<unknown>(`${DE_LA_ORDEN}/${descuentoId}/devoluciones`, datos);
  }

  autorizaciones(estado: EstadoDeAutorizacion | null) {
    return this.http.obtener<Autorizacion[]>(BANDEJA, estado ? { estado } : {});
  }

  autorizacion(id: string) {
    return this.http.obtener<DetalleDeAutorizacion>(`${BANDEJA}/${id}`);
  }

  resolver(id: string, datos: { decision: 'autorizar' | 'rechazar'; motivo?: string }) {
    return this.http.crear<unknown>(`${BANDEJA}/${id}/resolver`, datos);
  }

  retirar(id: string) {
    return this.http.crear<unknown>(`${BANDEJA}/${id}/retirar`, {});
  }

  /** Pide dejar sin efecto una devolución autorizada que no se va a usar; la aprueba otra persona. */
  quitar(id: string, motivo: string) {
    return this.http.crear<unknown>(`${BANDEJA}/${id}/quitar`, { motivo });
  }
}

export const apiEmbargos = new ApiEmbargos(clienteHttp);
