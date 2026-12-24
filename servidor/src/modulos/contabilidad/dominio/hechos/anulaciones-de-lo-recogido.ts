import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import type { ClaseDeAnulacion } from './partida-contraria.js';
import type { EventoParaRegla } from './plan-de-hecho.js';

/** Los que publican la fecha del registro anulado y no la de la anulación. */
const FECHAN_EL_REGISTRO = new Set([
  'caja-chica.comprobante_quitado',
  'cuentas-por-liquidar.gasto_quitado',
  'inventarios.documento_anulado',
  'bancos.movimiento_eliminado',
  'bancos.movimiento_corregido',
  'cuentas-por-pagar.ajuste_anulado',
]);

/** El módulo olvida el registro en todos los cortes, sea cual sea el dato del evento. */
const RETROACTIVOS = new Set([
  'bancos.movimiento_eliminado',
  'bancos.movimiento_corregido',
  'inventarios.documento_anulado',
]);

interface DatosDeLaAnulacion {
  anulacionEnBancos?: 'sin_inverso' | 'con_inverso' | null;
  forma?: string | null;
  efecto?: string | null;
  motivo?: string | null;
  volvioALaBandeja?: boolean;
}

const sinInverso = ({ anulacionEnBancos, forma }: DatosDeLaAnulacion): boolean =>
  anulacionEnBancos === 'sin_inverso' || forma === 'sin_inverso';

/** Se desligó un cheque de apertura: el pago se anula sin tocar el banco y con la fecha del pago. */
const desligado = (nombre: string, { anulacionEnBancos, efecto }: DatosDeLaAnulacion): boolean =>
  nombre === 'cuentas-por-pagar.pago_anulado' && anulacionEnBancos === null && efecto === 'banco';

/** El día en que de verdad se anuló o corrigió: el del evento o, si trae otro, el de Guatemala en que ocurrió. */
export function diaDeLaAnulacion(evento: EventoParaRegla, fechaDelEvento: string): string {
  const datos = evento.datos as DatosDeLaAnulacion;
  const esOtra = FECHAN_EL_REGISTRO.has(evento.nombre) || sinInverso(datos) || desligado(evento.nombre, datos);
  return esOtra ? fechaLocalEn(evento.ocurridoEn, ZONA_HORARIA_POR_OMISION) : fechaDelEvento;
}

/** Cómo cuenta su módulo lo anulado; sin otra cosa, hasta el día antes de anularlo. */
export function claseDeLaAnulacion(evento: EventoParaRegla): ClaseDeAnulacion {
  const datos = evento.datos as DatosDeLaAnulacion;
  const devuelto = datos.motivo === 'devuelto_a_la_bandeja' || datos.volvioALaBandeja === true;
  return RETROACTIVOS.has(evento.nombre) || sinInverso(datos) || devuelto ? 'retroactiva' : 'por_fecha';
}

/** Activos fijos ya impide deshacer lo que recogió la apertura (CT-ORI-c): sus bajas siguen como siempre. */
export const loCuidaSuModulo = (nombre: string): boolean => nombre.startsWith('activos-fijos.');
