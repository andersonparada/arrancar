import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { esEmbargo, type ClaseDeDescuento } from '../datos-de-descuento.js';
import { DescuentoInvalido } from '../errores-de-descuento.js';
import { esFechaIso } from '../fecha-iso.js';
import type { DatosDelOficio, SolicitudDeOficio } from './datos-de-orden.js';

const HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** Lo que del descuento pesa en el oficio. */
export interface OrdenDelOficio {
  clase: ClaseDeDescuento;
  fechaDeNotificacion: string | null;
  alimentosAtrasadosDesde: string | null;
  /** En una continuación, el día en que se recibió la resolución que cambió la orden anterior. */
  oficioHasta?: string | null;
}

const texto = (valor: string | null | undefined): string | null => valor?.trim() || null;

function exigir(cumple: boolean, mensaje: string): void {
  if (!cumple) throw new DescuentoInvalido(mensaje);
}

const largo = (valor: string | null, minimo: number, maximo: number): boolean =>
  valor !== null && valor.length >= minimo && valor.length <= maximo;

const sinDatos = (solicitud: SolicitudDeOficio): boolean =>
  Object.values(solicitud).every((valor) => valor === null || valor === undefined || valor === false || valor === '');

/** El número (o «sin número»), la fecha, quién lo recibió y la hora, que es solo prueba. */
function delOficio(s: SolicitudDeOficio, orden: OrdenDelOficio) {
  const oficioSinNumero = s.oficioSinNumero ?? false;
  const oficioNumero = texto(s.oficioNumero);
  const oficioFecha = texto(s.oficioFecha);
  const recibidaPor = texto(s.recibidaPor);
  const recibidaALas = texto(s.recibidaALas);
  const origenDeLaHora = s.origenDeLaHora ?? null;
  exigir(oficioSinNumero === (oficioNumero === null), 'Escriba el número del oficio o marque que no lo trae.');
  exigir(oficioNumero === null || oficioNumero.length <= 60, 'El número del oficio va hasta 60 letras.');
  exigir(oficioFecha !== null && esFechaIso(oficioFecha), 'Escriba la fecha del oficio.');
  const recibidoEl = orden.oficioHasta ?? orden.fechaDeNotificacion!;
  exigir(oficioFecha! <= recibidoEl, 'El oficio no puede ser posterior a la fecha en que se recibió.');
  exigir(largo(recibidaPor, 3, 150), 'Escriba quién recibió el oficio: nombre y puesto.');
  exigir(recibidaALas === null || HORA.test(recibidaALas), 'La hora va como 14:30.');
  exigir((recibidaALas === null) === (origenDeLaHora === null), 'La hora lleva de dónde sale, y solo con hora.');
  return { oficioNumero, oficioSinNumero, oficioFecha, recibidaPor, recibidaALas, origenDeLaHora };
}

/**
 * A quién manda entregar. «Al beneficiario» no lleva texto: su nombre lo pone la base.
 * @throws DescuentoInvalido
 */
export function validarEntrega(s: SolicitudDeOficio) {
  const entregaOrdenada = s.entregaOrdenada ?? null;
  exigir(entregaOrdenada !== null, 'Diga a quién manda entregar el oficio.');
  const sinReceptor = entregaOrdenada === 'al_beneficiario' || entregaOrdenada === 'no_lo_dice';
  const receptorOrdenado = sinReceptor ? null : texto(s.receptorOrdenado);
  const cuentaDeEntrega = entregaOrdenada === 'a_una_cuenta' ? texto(s.cuentaDeEntrega) : null;
  exigir(sinReceptor || largo(receptorOrdenado, 3, 150), 'Escriba el juzgado o el titular de la cuenta.');
  exigir(entregaOrdenada !== 'a_una_cuenta' || largo(cuentaDeEntrega, 3, 60), 'Escriba la cuenta de entrega.');
  return { entregaOrdenada, receptorOrdenado, cuentaDeEntrega };
}

/** Los atrasos: desde cuándo (que decide la clase) solo si los trae; la cifra, solo si el oficio la da. */
function deLosAtrasos(s: SolicitudDeOficio, orden: OrdenDelOficio) {
  const traeAtrasos = s.traeAtrasos ?? null;
  const monto = texto(s.montoDeAtrasos);
  exigir(traeAtrasos !== null, 'Diga si el oficio manda cobrar atrasos.');
  exigir((traeAtrasos === 'si') === (orden.alimentosAtrasadosDesde !== null), 'Los atrasos llevan desde cuándo son.');
  exigir(monto === null || (traeAtrasos === 'si' && aCentavos(monto) > 0), 'El monto de atrasos va solo con atrasos.');
  return { traeAtrasos, montoDeAtrasos: monto === null ? null : deCentavos(aCentavos(monto)) };
}

const SIN_DATOS_DE_ALIMENTOS = {
  inicioSegunElOficio: null,
  rigeDesde: null,
  traeAtrasos: null,
  montoDeAtrasos: null,
  alcanzaLoRetenido: null,
};

/** Lo común no lleva nada de lo que dicen los alimentos. */
function sinLoDeAlimentos(s: SolicitudDeOficio) {
  const sobra = [s.inicioSegunElOficio, s.rigeDesde, s.traeAtrasos, s.montoDeAtrasos, s.alcanzaLoRetenido];
  exigir(!sobra.some(Boolean), 'Desde cuándo rige, los atrasos y lo ya retenido son solo del embargo por alimentos.');
  return SIN_DATOS_DE_ALIMENTOS;
}

/** Desde cuándo rigen según el oficio: la fecha va solo si la dice. */
function delInicio(s: SolicitudDeOficio) {
  const inicioSegunElOficio = s.inicioSegunElOficio ?? null;
  const rigeDesde = inicioSegunElOficio === 'fecha' ? texto(s.rigeDesde) : null;
  exigir(inicioSegunElOficio !== null, 'Diga desde cuándo rigen los alimentos según el oficio.');
  exigir(inicioSegunElOficio !== 'fecha' || esFechaIso(rigeDesde ?? ''), 'Escriba desde qué fecha rigen.');
  return { inicioSegunElOficio, rigeDesde };
}

/** Lo que solo dicen los oficios de alimentos. */
export function deLosAlimentos(s: SolicitudDeOficio, orden: OrdenDelOficio) {
  if (orden.clase !== 'embargo_alimentos') return sinLoDeAlimentos(s);
  const alcanzaLoRetenido = s.alcanzaLoRetenido ?? null;
  exigir(alcanzaLoRetenido !== null, 'Diga si el oficio alcanza lo ya retenido a otros embargos.');
  return { ...delInicio(s), alcanzaLoRetenido, ...deLosAtrasos(s, orden) };
}

/**
 * Los datos del oficio de un embargo, revisados (§43.3 a); `null` en lo que no es embargo, que no los lleva. El mismo
 * expediente lo resuelve quien registra: aquí solo pasa lo que se guarda.
 * @throws DescuentoInvalido
 */
export function validarOficio(solicitud: SolicitudDeOficio, orden: OrdenDelOficio): DatosDelOficio | null {
  if (!esEmbargo(orden.clase)) {
    exigir(sinDatos(solicitud), 'Los datos del oficio son solo de los embargos.');
    return null;
  }
  const contenido = solicitud.queTraeElOficio ?? null;
  return {
    ...delOficio(solicitud, orden),
    ...validarEntrega(solicitud),
    ...deLosAlimentos(solicitud, orden),
    queTraeElOficio: contenido === 'nuevo_total' ? null : contenido,
  };
}
