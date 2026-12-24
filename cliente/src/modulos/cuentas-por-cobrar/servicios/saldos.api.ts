import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  AjusteDeSaldo,
  ConstanciaDeDevolucion,
  ConsultaDeDevoluciones,
  Devolucion,
  MediosParaDevolver,
  PaginaDeDevoluciones,
  SaldoAFavor,
  SolicitudDeCruce,
  SolicitudDeDevolucion,
} from './tipos-de-saldos';

export type * from './tipos-de-saldos';

const RUTA = '/cuentas-por-cobrar';

/** Saldo a favor de los clientes, anulación de cobros, devoluciones y diferencias menores. */
export class ApiSaldos {
  constructor(private readonly http: ClienteHttp) {}

  saldoAFavor(clienteId: string) {
    return this.http.obtener<SaldoAFavor>(`${RUTA}/clientes/${clienteId}/saldo-a-favor`);
  }

  aplicarRecibo(cobroId: string, aplicaciones: { cargoId: string; monto: string }[]) {
    return this.http.crear<unknown>(`${RUTA}/cobros/${cobroId}/aplicar`, { aplicaciones });
  }

  cruzar(cobroId: string, solicitud: SolicitudDeCruce) {
    return this.http.crear<unknown>(`${RUTA}/cobros/${cobroId}/cruzar`, solicitud);
  }

  quitarAplicacionDeCobro(aplicacionId: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/aplicaciones-de-cobros/${aplicacionId}/quitar`, { motivo });
  }

  anularCobro(cobroId: string, motivo: string, autorizacionId: string | null) {
    return this.http.crear<unknown>(`${RUTA}/cobros/${cobroId}/anular`, {
      motivo,
      ...(autorizacionId ? { autorizacionId } : {}),
    });
  }

  /** La venta directa: ahí se piden las autorizaciones de lo que no pasa por una caja. */
  cajaDeAutorizaciones() {
    return this.http.obtener<{ cajaId: string }>(`${RUTA}/autorizaciones/caja`);
  }

  devoluciones(consulta: ConsultaDeDevoluciones) {
    return this.http.obtener<PaginaDeDevoluciones>(`${RUTA}/devoluciones`, { ...consulta });
  }

  devolucion(id: string) {
    return this.http.obtener<Devolucion>(`${RUTA}/devoluciones/${id}`);
  }

  mediosParaDevolver() {
    return this.http.obtener<MediosParaDevolver>(`${RUTA}/devoluciones/medios`);
  }

  devolver(solicitud: SolicitudDeDevolucion) {
    return this.http.crear<Devolucion>(`${RUTA}/devoluciones`, solicitud);
  }

  anularDevolucion(id: string, motivo: string) {
    return this.http.crear<unknown>(`${RUTA}/devoluciones/${id}/anular`, { motivo });
  }

  constanciaDeDevolucion(id: string) {
    return this.http.crear<ConstanciaDeDevolucion>(`${RUTA}/devoluciones/${id}/constancia`, {});
  }

  marcarHojaArchivada(id: string, archivada: boolean) {
    return this.http.reemplazar<Devolucion>(`${RUTA}/devoluciones/${id}/hoja-archivada`, { archivada });
  }

  ajustesDelDocumento(documentoId: string) {
    return this.http.obtener<AjusteDeSaldo[]>(`${RUTA}/documentos/${documentoId}/ajustes`);
  }

  registrarAjuste(solicitud: { documentoId: string; monto: string; motivo: string }) {
    return this.http.crear<AjusteDeSaldo>(`${RUTA}/ajustes`, solicitud);
  }

  anularAjuste(id: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/ajustes/${id}/anular`, { motivo });
  }
}

export const apiSaldos = new ApiSaldos(clienteHttp);
