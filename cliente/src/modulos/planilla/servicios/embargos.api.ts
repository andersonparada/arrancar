import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  Autorizacion,
  DatosDeResolucion,
  DetalleDeAutorizacion,
  EstadoDeAutorizacion,
  ResolucionConTerminacion,
  ResumenDeResoluciones,
  DatosDelOficio,
  EntregaPorEnviar,
  TrasladoPosible,
} from './embargos.tipos';
import type { CorreccionDeLaClase, VistaDeLaClase } from './embargos-de-clase.tipos';
import type { CorreccionDeLoQuePide, LoRetenidoDeMas, SolicitudDeDevolucionDeMas } from './embargos-de-mas.tipos';
import type { DescuentoConAdvertencias } from './descuentos.tipos';

export type * from './embargos.tipos';
export type * from './embargos-de-clase.tipos';
export type * from './embargos-de-mas.tipos';

const DE_LA_ORDEN = '/planilla/descuentos';
const BANDEJA = '/planilla/autorizaciones-de-embargos';

/**
 * Las resoluciones del juzgado, las correcciones de una orden ya aplicada, lo retenido de más y su devolución, y la
 * bandeja donde otra persona autoriza.
 */
export class ApiEmbargos {
  constructor(private readonly http: ClienteHttp) {}

  resoluciones(descuentoId: string) {
    return this.http.obtener<ResumenDeResoluciones>(`${DE_LA_ORDEN}/${descuentoId}/resoluciones`);
  }

  registrarResolucion(descuentoId: string, datos: DatosDeResolucion) {
    return this.http.crear<ResolucionConTerminacion>(`${DE_LA_ORDEN}/${descuentoId}/resoluciones`, datos);
  }

  anularResolucion(resolucionId: string, motivo: string) {
    return this.http.crear<void>(`/planilla/resoluciones-de-embargos/${resolucionId}/anular`, { motivo });
  }

  solicitarDevolucion(descuentoId: string, datos: { resolucionId: string; monto: string; motivo: string }) {
    return this.http.crear<unknown>(`${DE_LA_ORDEN}/${descuentoId}/devoluciones`, datos);
  }

  /** Lo retenido de más de la orden, período por período, como lo mide el servidor. */
  /** Lo de más de todas las órdenes, en una sola petición. */
  todoLoRetenidoDeMas() {
    return this.http.obtener<LoRetenidoDeMas>('/planilla/embargos/retenido-de-mas');
  }

  retenidoDeMas(descuentoId: string) {
    return this.http.obtener<LoRetenidoDeMas>(`${DE_LA_ORDEN}/${descuentoId}/retenido-de-mas`);
  }

  /** Pide devolver lo de una causa; el monto lo pone el servidor y otra persona lo autoriza. */
  solicitarDevolucionDeMas(descuentoId: string, datos: SolicitudDeDevolucionDeMas) {
    return this.http.crear<unknown>(`${DE_LA_ORDEN}/${descuentoId}/devoluciones`, datos);
  }

  corregirLoQuePide(descuentoId: string, datos: CorreccionDeLoQuePide) {
    return this.http.reemplazar<DescuentoConAdvertencias>(`${DE_LA_ORDEN}/${descuentoId}/lo-que-pide`, datos);
  }

  /** Los cambios de clase de una orden y lo que faltó retener si es, o fuera, de alimentos. */
  verLaClase(descuentoId: string, supuestos: Record<string, string>) {
    return this.http.obtener<VistaDeLaClase>(`${DE_LA_ORDEN}/${descuentoId}/clase`, supuestos);
  }

  /** La orden se registró con la otra clase: alimentos que eran un embargo común, o al revés. */
  corregirClase(descuentoId: string, datos: CorreccionDeLaClase) {
    return this.http.reemplazar<DescuentoConAdvertencias>(`${DE_LA_ORDEN}/${descuentoId}/clase`, datos);
  }

  /** Completa o corrige los datos del oficio, también en una orden aplicada. */
  completarOficio(
    descuentoId: string,
    datos: DatosDelOficio & { alimentosAtrasadosDesde: string | null; motivo: string | null },
  ) {
    return this.http.reemplazar<DescuentoConAdvertencias>(`${DE_LA_ORDEN}/${descuentoId}/oficio`, datos);
  }

  cambiarEntrega(descuentoId: string, datos: EntregaPorEnviar) {
    return this.http.reemplazar<DescuentoConAdvertencias>(`${DE_LA_ORDEN}/${descuentoId}/entrega`, datos);
  }

  corregirRecepcion(descuentoId: string, datos: { fechaDeNotificacion: string; motivo: string }) {
    return this.http.reemplazar<DescuentoConAdvertencias>(`${DE_LA_ORDEN}/${descuentoId}/recepcion`, datos);
  }

  /** Pide que otra persona confirme que la anulación fue un error de registro. */
  confirmarAnulacion(descuentoId: string, motivo: string) {
    return this.http.crear<unknown>(`${DE_LA_ORDEN}/${descuentoId}/confirmar-anulacion`, { motivo });
  }

  /** Las resoluciones con las que se puede pedir liberar esa línea. */
  queLiberan(descuentoId: string, lineaDeReciboId: string) {
    const ruta = `${DE_LA_ORDEN}/${descuentoId}/liberaciones/resoluciones`;
    return this.http.obtener<{ resolucionIds: string[] }>(ruta, { lineaDeReciboId });
  }

  /** Lo más que hoy suelta esa resolución de la línea. */
  liberable(descuentoId: string, consulta: { resolucionId: string; lineaDeReciboId: string }) {
    return this.http.obtener<{ maximo: string }>(`${DE_LA_ORDEN}/${descuentoId}/liberaciones/posible`, consulta);
  }

  solicitarLiberacion(
    descuentoId: string,
    datos: { resolucionId: string; lineaDeReciboId: string; monto: string; motivo: string },
  ) {
    return this.http.crear<{ avisos: { codigo: string; mensaje: string }[] }>(
      `${DE_LA_ORDEN}/${descuentoId}/liberaciones`,
      datos,
    );
  }

  /** A qué órdenes se puede pasar lo retenido de esa línea, con qué resolución y hasta cuánto. */
  reasignable(descuentoId: string, lineaDeReciboId: string) {
    return this.http.obtener<TrasladoPosible[]>(`${DE_LA_ORDEN}/${descuentoId}/reasignable`, { lineaDeReciboId });
  }

  solicitarReasignacion(
    descuentoId: string,
    datos: { resolucionId: string; lineaDeReciboId: string; ordenDestinoId: string; monto: string; motivo: string },
  ) {
    return this.http.crear<unknown>(`${DE_LA_ORDEN}/${descuentoId}/reasignaciones`, datos);
  }

  autorizaciones(estado: EstadoDeAutorizacion | null) {
    return this.http.obtener<Autorizacion[]>(BANDEJA, estado ? { estado } : {});
  }

  autorizacion(id: string) {
    return this.http.obtener<DetalleDeAutorizacion>(`${BANDEJA}/${id}`);
  }

  resolver(
    id: string,
    datos: {
      decision: 'autorizar' | 'rechazar';
      motivo?: string;
      revisoElDocumento?: boolean;
      huellaDeLoRevisado?: string;
    },
  ) {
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
