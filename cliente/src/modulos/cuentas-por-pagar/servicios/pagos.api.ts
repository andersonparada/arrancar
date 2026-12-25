import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { CorreoResumen } from '@/modulos/core/servicios/correos.api';
import type {
  ComprobanteDePago,
  ConsultaDePagos,
  FichaDePago,
  PaginaDePagos,
  SolicitudDeAnulacion,
  SolicitudDeDiferencia,
  SolicitudDeReaplicacion,
} from './tipos-de-consulta-de-pagos';
import type { AvisoDePago, SolicitudDeAviso } from './tipos-de-avisos-de-pago';
import type {
  ChequeDeApertura,
  FormaDePagoNuevo,
  MediosDePago,
  NotaParaLigar,
  PagoRegistrado,
  PaginaDeProveedoresPorPagar,
  ParaPagar,
  SolicitudConLoGuardado,
  SolicitudDePago,
} from './tipos-de-pagos';

export type * from './tipos-de-pagos';
export type * from './tipos-de-avisos-de-pago';

const RUTA = '/cuentas-por-pagar';

/** El máximo que el servidor deja pedir de una vez. */
export const LIMITE_DE_PAGINA = 200;

/** Cada forma tiene su ruta (y su permiso en el servidor). */
const RUTA_POR_FORMA: Record<FormaDePagoNuevo, string> = {
  cheque: `${RUTA}/pagos`,
  nota_de_debito: `${RUTA}/pagos`,
  tarjeta: `${RUTA}/pagos`,
  nota_ligada: `${RUTA}/pagos/ligar`,
  cuenta_de_apertura: `${RUTA}/pagos/apertura`,
  cheque_de_apertura: `${RUTA}/pagos/cheque-de-apertura`,
};

export class ApiPagos {
  constructor(private readonly http: ClienteHttp) {}

  /** Los proveedores con algo autorizado por pagar (los que lleven `buscar` en el nombre), para elegir a quién se paga. */
  proveedoresPorPagar(pagina = 1, buscar = '') {
    return this.http.obtener<PaginaDeProveedoresPorPagar>(`${RUTA}/pagos/proveedores-por-pagar`, {
      pagina,
      limite: LIMITE_DE_PAGINA,
      ...(buscar ? { buscar } : {}),
    });
  }

  /** Lo que se puede pagar del proveedor; `contrasenaId` es la que se abre primero y `fecha` fija el mes de la suma. */
  paraPagar(proveedorId: string, filtro: { contrasenaId?: string; fecha?: string } = {}) {
    return this.http.obtener<ParaPagar>(`${RUTA}/proveedores/${proveedorId}/para-pagar`, { ...filtro });
  }

  /** Las cuentas de Bancos para pagar; con `conTarjetas` salen también las tarjetas de crédito (forma «Tarjeta»). */
  medios(fecha?: string, conTarjetas = false) {
    return this.http.obtener<MediosDePago>(`${RUTA}/pagos/medios`, {
      ...(fecha ? { fecha } : {}),
      ...(conTarjetas ? { conTarjetas: 'true' } : {}),
    });
  }

  /** Las más recientes con algo disponible (acotadas por cuenta y fechas), hasta el máximo del servidor. */
  notasParaLigar(filtro: Record<string, string> = {}) {
    return this.http.obtener<{ elementos: NotaParaLigar[] }>(`${RUTA}/pagos/notas-para-ligar`, {
      ...filtro,
      limite: LIMITE_DE_PAGINA,
    });
  }

  /** Los posfechados de la carga inicial sin ligar; los del nombre del proveedor vienen primero. */
  chequesDeApertura(proveedorId: string) {
    return this.http.obtener<{ elementos: ChequeDeApertura[] }>(`${RUTA}/cheques-de-apertura`, { proveedorId });
  }

  /** Los cheques en circulación de la carga inicial, para el campo informativo de la cuenta de apertura. */
  chequesEnCirculacion(proveedorId: string) {
    return this.http.obtener<{ elementos: ChequeDeApertura[] }>(`${RUTA}/cheques-de-apertura/en-circulacion`, {
      proveedorId,
    });
  }

  /** Suelta el pago de su cheque de apertura sin anularlo en Bancos: el pago queda anulado y sus cargos, pendientes. */
  desligar(id: string, motivo: string) {
    return this.http.crear<PagoRegistrado>(`${RUTA}/pagos/${id}/desligar`, { motivo });
  }

  registrar(solicitud: SolicitudDePago) {
    return this.http.crear<PagoRegistrado>(RUTA_POR_FORMA[solicitud.forma], solicitud);
  }

  /** Guarda el pago y saca el efectivo del dinero guardado, todo en el mismo acto. */
  pagarConLoGuardado(solicitud: SolicitudConLoGuardado) {
    return this.http.crear<PagoRegistrado>(`${RUTA}/pagos/con-dinero-guardado`, solicitud);
  }

  listar(consulta: ConsultaDePagos) {
    return this.http.obtener<PaginaDePagos>(`${RUTA}/pagos`, { ...consulta });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDePago>(`${RUTA}/pagos/${id}`);
  }

  comprobante(id: string) {
    return this.http.obtener<ComprobanteDePago>(`${RUTA}/pagos/${id}/comprobante`);
  }

  /** El aviso de pago por correo: a quién se le puede mandar, la vista previa y lo que ya salió. */
  aviso(id: string) {
    return this.http.obtener<AvisoDePago>(`${RUTA}/pagos/${id}/aviso`);
  }

  enviarAviso(id: string, solicitud: SolicitudDeAviso) {
    return this.http.crear<CorreoResumen>(`${RUTA}/pagos/${id}/aviso`, solicitud);
  }

  cancelarAviso(id: string, correoId: string, motivo: string) {
    return this.http.crear<CorreoResumen>(`${RUTA}/pagos/${id}/aviso/${correoId}/cancelar`, { motivo });
  }

  anular(id: string, solicitud: SolicitudDeAnulacion) {
    return this.http.crear<PagoRegistrado>(`${RUTA}/pagos/${id}/anular`, solicitud);
  }

  reaplicar(id: string, solicitud: SolicitudDeReaplicacion) {
    return this.http.crear<PagoRegistrado>(`${RUTA}/pagos/${id}/reaplicar`, solicitud);
  }

  saldarDiferencia(id: string, solicitud: SolicitudDeDiferencia) {
    return this.http.crear<PagoRegistrado>(`${RUTA}/pagos/${id}/diferencias`, solicitud);
  }
}

export const apiPagos = new ApiPagos(clienteHttp);
