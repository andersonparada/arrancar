/** En qué va la factura de una venta con certificador y qué se puede hacer con ella (FEL-C8). Sin base ni red. */
import type { SolicitudDelDocumento } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { AtascoDeLaAnulacion } from './atasco-de-la-anulacion.js';
import { pasoElPlazo, type PlazoDeEmision } from './plazo-de-emision.js';
import type { EstadoDeTramite } from './tramite-fel.js';
import type { ReceptorDeLaVenta } from './receptor-de-factura.js';

export type EstadoDeLaFacturaElectronica =
  /** Pedido sin entregar: su factura se pide al entregarlo. */
  | 'pedido'
  | 'certificando'
  | 'requiere_atencion'
  | 'rechazada'
  /** La SAT rechazó la ya certificada: falta la factura que la sustituye. */
  | 'rechazada_por_la_sat'
  | 'certificada'
  /** Se cerró con motivo: la venta queda sin factura válida para siempre. */
  | 'sin_factura_valida'
  /** Se anuló sin llegar a tener factura. */
  | 'sin_factura';

export interface VentaConCertificadorLeida {
  estado: 'vigente' | 'anulada';
  estadoFiscal: string;
  fechaDeEntrega: string | null;
  receptor: ReceptorDeLaVenta;
  vendidaPor: string;
  /** Su certificación vigente es la que la SAT rechazó. */
  rechazadaPorLaSat?: boolean;
  cerradaSinFactura?: boolean;
}

export interface FacturaElectronicaDto {
  estado: EstadoDeLaFacturaElectronica;
  /** Por qué no ha salido; nulo si no hay nada que explicar. */
  explicacion: string | null;
  documento: { serie: string; numero: string; autorizacion: string } | null;
  esDePractica: boolean;
  tienePdf: boolean;
  tieneXml: boolean;
  receptor: ReceptorDeLaVenta;
  /** `anular` es también pedir la anulación de la certificada o terminar la que la SAT ya anuló. */
  acciones: {
    corregir: boolean;
    emitirConFechaDeHoy: boolean;
    anular: boolean;
    sustituir?: true;
    registrarSustituta?: true;
    cerrarSinFactura?: true;
  };
  /** La anulación pedida al certificador, si se pidió alguna; `porQueFalta` dice el rechazo o lo que queda pendiente. */
  anulacion?: AnulacionPedidaAlCertificador | null;
  /** Se puede entrar a devolver: está certificada, entregada y sin otra cosa esperando a la SAT. */
  puedeDevolver?: true;
  /** La nota pedida para una devolución y que no terminó: se espera, falta algo o la rechazó. */
  devolucion?: DevolucionPedidaAlCertificador;
  /** Las notas que el certificador ya emitió por devoluciones de esta venta. */
  notas?: NotaDeDevolucion[];
}

export type DevolucionPedidaAlCertificador = AnulacionPedidaAlCertificador & {
  /** La nota rechazada que ya se dijo que no se va a repetir. */
  descartada?: true;
  /** La nota rechazada que todavía se puede descartar. */
  descartable?: true;
};

export interface NotaDeDevolucion {
  tramiteId: string;
  /** «serie-número». */
  documento: string;
  tienePdf: boolean;
  tieneXml: boolean;
}

export interface AnulacionPedidaAlCertificador {
  estado: EstadoDeTramite;
  porQueFalta: string | null;
  /** Mientras se espera a la SAT: por qué no va a avanzar sola. */
  atasco?: AtascoDeLaAnulacion;
  /** La que la SAT no aceptó y nadie ha marcado como vista. */
  porEntender?: true;
}

export interface MomentoDeLaFactura {
  hoy: string;
  plazo: PlazoDeEmision;
  anulacion?: AnulacionPedidaAlCertificador | null;
}

const SIN_SALIR: readonly string[] = ['pendiente', 'rechazada', 'cancelada'];

const sinCertificar = ({ estado, estadoFiscal }: VentaConCertificadorLeida) =>
  estado === 'vigente' && (estadoFiscal === 'por_certificar' || estadoFiscal === 'rechazado');

/** Ya salió, pudo salir o su respuesta todavía no se anota: no se toca. */
const enCurso = ({ estadoFiscal }: VentaConCertificadorLeida, solicitud: SolicitudDelDocumento | null) => {
  if (!solicitud) return false;
  if (solicitud.estado === 'rechazada' && estadoFiscal === 'por_certificar') return true;
  return !SIN_SALIR.includes(solicitud.estado);
};

const detenida = ({ conexionDetenida, estado }: SolicitudDelDocumento) =>
  conexionDetenida && (estado === 'pendiente' || estado === 'incierta');

function requiereAtencion(solicitud: SolicitudDelDocumento | null): boolean {
  if (!solicitud) return true;
  if (solicitud.estado === 'en_revision' || solicitud.estado === 'cancelada') return true;
  return detenida(solicitud) || (solicitud.estado === 'certificada' && solicitud.errorDeEntrega !== null);
}

/** Certificada y sin el motivo de la SAT es la sustituta que se está registrando, no la rechazada. */
function sustitutaPorRegistrar(solicitud: SolicitudDelDocumento | null): EstadoDeLaFacturaElectronica | null {
  if (solicitud?.estado !== 'certificada' || solicitud.motivoDeLaSat) return null;
  return solicitud.errorDeEntrega ? 'requiere_atencion' : 'certificando';
}

/** La sustituta que va en camino; la rechazada misma (o una sustituta fallida) deja la venta por sustituir. */
export function estadoDeLaSustitucion(solicitud: SolicitudDelDocumento | null): EstadoDeLaFacturaElectronica {
  if (solicitud?.estado === 'en_revision') return 'requiere_atencion';
  const porRegistrar = sustitutaPorRegistrar(solicitud);
  if (porRegistrar) return porRegistrar;
  return SALIENDO.includes(solicitud?.estado ?? '') ? 'certificando' : 'rechazada_por_la_sat';
}

const SALIENDO: readonly string[] = ['pendiente', 'enviando', 'incierta', 'recibida'];

/** La anulada con su factura rechazada no tuvo factura. */
function estadoDeLaRechazada(
  { estado, cerradaSinFactura }: VentaConCertificadorLeida,
  solicitud: SolicitudDelDocumento | null,
): EstadoDeLaFacturaElectronica {
  if (cerradaSinFactura) return 'sin_factura_valida';
  return estado === 'anulada' ? 'sin_factura' : estadoDeLaSustitucion(solicitud);
}

export function estadoDeLaFactura(
  venta: VentaConCertificadorLeida,
  solicitud: SolicitudDelDocumento | null,
): EstadoDeLaFacturaElectronica {
  if (venta.rechazadaPorLaSat) return estadoDeLaRechazada(venta, solicitud);
  if (venta.estadoFiscal === 'certificado') return 'certificada';
  if (venta.estado === 'anulada') return 'sin_factura';
  if (venta.estadoFiscal === 'rechazado') return 'rechazada';
  if (!venta.fechaDeEntrega) return 'pedido';
  return requiereAtencion(solicitud) ? 'requiere_atencion' : 'certificando';
}

const EXPLICACIONES = {
  detenida: 'La conexión con el certificador está detenida: hay que reanudarla en Mi certificador.',
  en_revision: 'No se sabe si la factura salió: quien resuelve las facturas la tiene que revisar.',
  incierta:
    'Se cortó la conexión con el certificador: estamos revisando si la factura salió. Mientras no se sepa, la venta no se puede anular.',
} as const;

function explicacionDe(estado: EstadoDeLaFacturaElectronica, solicitud: SolicitudDelDocumento | null) {
  if (!solicitud || estado === 'certificada' || estado === 'sin_factura') return null;
  if (estado.startsWith('rechazada')) {
    return solicitud.motivoDeLaSat ?? solicitud.motivoDeRechazo;
  }
  if (detenida(solicitud)) return EXPLICACIONES.detenida;
  return explicacionPorEstado(solicitud);
}

function explicacionPorEstado({ estado, errorDeEntrega }: SolicitudDelDocumento) {
  return estado === 'en_revision' || estado === 'incierta' ? EXPLICACIONES[estado] : errorDeEntrega;
}

/** Mientras se espera a la SAT no se vuelve a pedir; rechazada o por completar, sí. */
export const TRAMITE_EN_ESPERA: readonly EstadoDeTramite[] = ['en_tramite', 'esperando_confirmacion'];

const sePuedePedirLaAnulacion = (
  { estado, estadoFiscal }: VentaConCertificadorLeida,
  anulacion: AnulacionPedidaAlCertificador | null | undefined,
) =>
  estado === 'vigente' &&
  estadoFiscal === 'certificado' &&
  !TRAMITE_EN_ESPERA.includes(anulacion?.estado ?? 'rechazado');

function accionesDe(
  venta: VentaConCertificadorLeida,
  solicitud: SolicitudDelDocumento | null,
  { hoy, plazo, anulacion }: MomentoDeLaFactura,
): FacturaElectronicaDto['acciones'] {
  const libre = sinCertificar(venta) && !enCurso(venta, solicitud);
  if (venta.rechazadaPorLaSat) return accionesDeLaRechazada(venta, solicitud);
  const entregada = venta.fechaDeEntrega;
  const pasado = !!entregada && pasoElPlazo(entregada, hoy, plazo);
  return {
    anular: libre || sePuedePedirLaAnulacion(venta, anulacion),
    // Pasado el plazo la corrección sigue: va junto con emitirla con la fecha de hoy.
    corregir: libre && !!entregada && venta.estadoFiscal === 'rechazado',
    emitirConFechaDeHoy: libre && pasado,
  };
}

/** De la que la SAT rechazó: sustituirla, registrar la hecha por fuera, anular la venta o cerrarla con motivo. */
function accionesDeLaRechazada(venta: VentaConCertificadorLeida, solicitud: SolicitudDelDocumento | null) {
  const ninguna = { anular: false, corregir: false, emitirConFechaDeHoy: false };
  if (estadoDeLaFactura(venta, solicitud) !== 'rechazada_por_la_sat') return ninguna;
  return {
    ...ninguna,
    anular: true,
    sustituir: true as const,
    registrarSustituta: true as const,
    cerrarSinFactura: true as const,
  };
}

const documentoDe = (solicitud: SolicitudDelDocumento | null) => {
  if (!solicitud?.serie || !solicitud.numero || !solicitud.autorizacion) return null;
  return { serie: solicitud.serie, numero: solicitud.numero, autorizacion: solicitud.autorizacion };
};

/** Los archivos y la numeración solo existen con la factura ya certificada. */
function archivosDe(estado: EstadoDeLaFacturaElectronica, solicitud: SolicitudDelDocumento | null) {
  const lista = estado === 'certificada' ? solicitud : null;
  return { documento: documentoDe(lista), tienePdf: !!lista?.tienePdf, tieneXml: !!lista?.tieneXml };
}

export function facturaElectronicaDe(
  venta: VentaConCertificadorLeida,
  solicitud: SolicitudDelDocumento | null,
  momento: MomentoDeLaFactura,
): FacturaElectronicaDto {
  const estado = estadoDeLaFactura(venta, solicitud);
  return {
    estado,
    explicacion: explicacionDe(estado, solicitud),
    ...archivosDe(estado, solicitud),
    esDePractica: !!solicitud?.esDePractica,
    receptor: venta.receptor,
    acciones: accionesDe(venta, solicitud, momento),
    ...(momento.anulacion !== undefined && { anulacion: momento.anulacion }),
  };
}
