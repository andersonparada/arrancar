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
  /** Lo dice Cultivos: la labor es anterior al inicio de la empresa y su módulo la olvida en todos los cortes. */
  anteriorAlInicio?: boolean;
}

const sinInverso = ({ anulacionEnBancos, forma }: DatosDeLaAnulacion): boolean =>
  anulacionEnBancos === 'sin_inverso' || forma === 'sin_inverso';

/** Se desligó un cheque de apertura: el pago se anula sin tocar el banco y con la fecha del pago. */
export const desligado = (nombre: string, { anulacionEnBancos, efecto }: DatosDeLaAnulacion): boolean =>
  nombre === 'cuentas-por-pagar.pago_anulado' && anulacionEnBancos === null && efecto === 'banco';

/** El día en que de verdad se anuló o corrigió: el del evento o, si trae otro, el de Guatemala en que ocurrió. */
export function diaDeLaAnulacion(evento: EventoParaRegla, fechaDelEvento: string): string {
  const datos = evento.datos as DatosDeLaAnulacion;
  const esOtra = FECHAN_EL_REGISTRO.has(evento.nombre) || sinInverso(datos) || desligado(evento.nombre, datos);
  return esOtra ? fechaLocalEn(evento.ocurridoEn, ZONA_HORARIA_POR_OMISION) : fechaDelEvento;
}

/** Cómo cuenta su módulo lo anulado; sin otra cosa, hasta el día antes de anularlo. */
export function claseDeLaAnulacion(evento: Pick<EventoParaRegla, 'nombre' | 'datos'>): ClaseDeAnulacion {
  const datos = evento.datos as DatosDeLaAnulacion;
  const devuelto = datos.motivo === 'devuelto_a_la_bandeja' || datos.volvioALaBandeja === true;
  const olvidado = sinInverso(datos) || devuelto || desligado(evento.nombre, datos) || datos.anteriorAlInicio === true;
  return RETROACTIVOS.has(evento.nombre) || olvidado ? 'retroactiva' : 'por_fecha';
}

/** Activos fijos ya impide deshacer lo que recogió la apertura (CT-ORI-c): sus bajas siguen como siempre. */
export const loCuidaSuModulo = (nombre: string): boolean => nombre.startsWith('activos-fijos.');

/** Los que un rearme de la apertura vuelve a evaluar si quedaron pendientes: lo que trae la nueva puede ser otra cosa. */
export const EVENTOS_DE_ANULACION: readonly string[] = [
  ...['movimiento_anulado', 'movimiento_corregido', 'movimiento_eliminado', 'transferencia_anulada'].map(
    (nombre) => `bancos.${nombre}`,
  ),
  'bancos.cheque_posfechado_anulado',
  ...['arqueo_anulado', 'cambio_de_monto_anulado', 'comprobante_quitado', 'reposicion_anulada'].map(
    (nombre) => `caja-chica.${nombre}`,
  ),
  ...['anticipo_anulado', 'anticipo_reabierto', 'gasto_quitado'].map((nombre) => `cuentas-por-liquidar.${nombre}`),
  ...['ajuste_anulado', 'documento_anulado', 'pago_anulado', 'reintegro_anulado'].map(
    (nombre) => `cuentas-por-pagar.${nombre}`,
  ),
  ...['retiro_anulado', 'retiro_reabierto'].map((nombre) => `cuentas-por-pagar.${nombre}`),
  ...['ajuste_de_renta_anulado', 'aplicacion_anulada', 'asignacion_anulada', 'cargo_de_depreciacion_anulado'].map(
    (nombre) => `cultivos.${nombre}`,
  ),
  ...['cosecha_anulada', 'inicio_de_produccion_anulado', 'perdida_anulada', 'renta_en_especie_anulada'].map(
    (nombre) => `cultivos.${nombre}`,
  ),
  'cultivos.compra_ya_contada_anulada',
  ...['ciclo_reabierto', 'costo_de_planilla_anulado', 'jornales_anulados', 'reparto_anulado'].map(
    (nombre) => `cultivos.${nombre}`,
  ),
  ...['deterioro_anulado', 'documento_anulado', 'saldo_inicial_corregido', 'saldo_inicial_eliminado'].map(
    (nombre) => `inventarios.${nombre}`,
  ),
  ...['documento_anulado', 'documento_eliminado'].map((nombre) => `libro-de-compras.${nombre}`),
  'multimoneda.cierre_cambiario_anulado',
  'cuentas-por-cobrar.venta_anulada',
  'cuentas-por-cobrar.devolucion_de_venta_anulada',
  'cuentas-por-cobrar.devolucion_anulada',
  'cuentas-por-cobrar.cobro_anulado',
  'libro-de-ventas.documento_anulado',
  'libro-de-ventas.documento_eliminado',
  'cuentas-por-cobrar.deposito_de_efectivo_anulado',
  'cuentas-por-cobrar.salida_de_valores_anulada',
  'cuentas-por-cobrar.ajuste_de_conteo_anulado',
  ...['abono_anulado', 'anticipo_anulado', 'condonacion_anulada', 'deuda_anulada', 'pago_anulado'].map(
    (nombre) => `planilla.${nombre}`,
  ),
  ...['pago_de_declaracion_anulado', 'pago_de_isr_anulado', 'planilla_anulada', 'reintegro_anulado'].map(
    (nombre) => `planilla.${nombre}`,
  ),
  'planilla.retiro_anulado',
  'planilla.pago_de_retencion_anulado',
  'planilla.reasignacion_de_retencion_quitada',
  'planilla.ajuste_minimo_anulado',
];

/** El alta que una anulación deja sin partida cuando se cancela, y con qué se reconoce que anuló y no devolvió. */
export interface AltaQueSeAnula {
  alta: string;
  anulacion: string;
  /** El dato que identifica el documento en los dos eventos. */
  llave: string;
  /** Sin ella, toda anulación cuenta: lo devuelto a la bandeja lo trae la apertura sin asignar y no se cuenta. */
  soloSi?: { dato: string; valor: string };
}

/** Lo que el módulo que informa cuenta por fecha: registrado tarde y anulado, la apertura nueva lo trae. */
export const ALTAS_QUE_SE_ANULAN: readonly AltaQueSeAnula[] = [
  // Con inverso, Bancos cuenta el original hasta la fecha del inverso; sin él lo olvida y no hay nada que volver a hacer.
  {
    alta: 'bancos.movimiento_registrado',
    anulacion: 'bancos.movimiento_anulado',
    llave: 'movimientoId',
    soloSi: { dato: 'forma', valor: 'con_inverso' },
  },
  {
    alta: 'bancos.transferencia_registrada',
    anulacion: 'bancos.transferencia_anulada',
    llave: 'transferenciaId',
    soloSi: { dato: 'forma', valor: 'con_inverso' },
  },
  // Cultivos cuenta la labor hasta que se anula; la anterior al inicio de la empresa la olvida y no se asienta nada.
  { alta: 'cultivos.jornales_devengados', anulacion: 'cultivos.jornales_anulados', llave: 'laborId' },
  {
    alta: 'cultivos.costo_de_planilla_asignado',
    anulacion: 'cultivos.costo_de_planilla_anulado',
    llave: 'planillaId',
  },
  {
    alta: 'libro-de-compras.documento_registrado',
    anulacion: 'libro-de-compras.documento_anulado',
    llave: 'documentoId',
  },
  {
    alta: 'caja-chica.comprobante_asignado',
    anulacion: 'caja-chica.comprobante_quitado',
    llave: 'comprobanteId',
    soloSi: { dato: 'motivo', valor: 'anulado' },
  },
  {
    alta: 'cuentas-por-liquidar.gasto_asignado',
    anulacion: 'cuentas-por-liquidar.gasto_quitado',
    llave: 'gastoId',
    soloSi: { dato: 'volvioALaBandeja', valor: 'false' },
  },
  {
    alta: 'planilla.retencion_reasignada',
    anulacion: 'planilla.reasignacion_de_retencion_quitada',
    llave: 'autorizacionId',
  },
];

/**
 * Las anulaciones que, deshechas sus partidas al rearmar la apertura, se vuelven a evaluar en vez de quedar como
 * anteriores al inicio: la apertura nueva trae lo que anularon.
 */
export const SE_VUELVEN_A_ASENTAR: readonly string[] = [
  ...ALTAS_QUE_SE_ANULAN.map(({ anulacion }) => anulacion),
  'cuentas-por-pagar.ajuste_anulado',
];
