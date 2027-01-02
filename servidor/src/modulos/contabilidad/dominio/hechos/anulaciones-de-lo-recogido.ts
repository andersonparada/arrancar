import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import type { ClaseDeAnulacion } from './partida-contraria.js';
import type { EventoParaRegla } from './plan-de-hecho.js';

export const REAPERTURA_DE_ANTICIPO = 'cuentas-por-liquidar.anticipo_reabierto';

/** Los que publican la fecha del registro anulado y no la de la anulación. */
const FECHAN_EL_REGISTRO = new Set([
  'caja-chica.comprobante_quitado',
  'cuentas-por-liquidar.gasto_quitado',
  'inventarios.documento_anulado',
  'inventarios.deterioro_anulado',
  'inventarios.entrada_desligada',
  'inventarios.baja_por_facturar_deshecha',
  'produccion.orden_anulada',
  'produccion.actualizacion_anulada',
  'produccion.correccion_de_peso_anulada',
  'bancos.movimiento_eliminado',
  'bancos.movimiento_corregido',
  'cuentas-por-pagar.ajuste_anulado',
  'planilla.ajuste_minimo_anulado',
]);

/** El módulo olvida el registro en todos los cortes, sea cual sea el dato del evento. */
const RETROACTIVOS = new Set([
  'bancos.movimiento_eliminado',
  'bancos.movimiento_corregido',
  'inventarios.documento_anulado',
  'inventarios.deterioro_anulado',
  'inventarios.entrada_desligada',
  'inventarios.baja_por_facturar_deshecha',
  // El Libro de compras calcula su saldo solo con los pagos vigentes: el quitado no cuenta en ningún corte.
  'libro-de-compras.pago_anulado',
  // Sus documentos de Inventarios se anulan con ellas, así que la apertura las olvida en todos los cortes.
  'produccion.orden_anulada',
  'produccion.actualizacion_anulada',
  'produccion.correccion_de_peso_anulada',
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

/** Reabrir borra la liquidación en todos los cortes; solo el inverso de Bancos deja contar su movimiento por fecha. */
const reabiertoSinInverso = (nombre: string, { anulacionEnBancos }: DatosDeLaAnulacion): boolean =>
  nombre === REAPERTURA_DE_ANTICIPO && anulacionEnBancos !== 'con_inverso';

/** El día en que de verdad se anuló o corrigió: el del evento o, si trae otro, el de Guatemala en que ocurrió. */
export function diaDeLaAnulacion(evento: EventoParaRegla, fechaDelEvento: string): string {
  const datos = evento.datos as DatosDeLaAnulacion;
  const sinFechaPropia = sinInverso(datos) || reabiertoSinInverso(evento.nombre, datos);
  const esOtra = FECHAN_EL_REGISTRO.has(evento.nombre) || sinFechaPropia || desligado(evento.nombre, datos);
  return esOtra ? fechaLocalEn(evento.ocurridoEn, ZONA_HORARIA_POR_OMISION) : fechaDelEvento;
}

/** Cómo cuenta su módulo lo anulado; sin otra cosa, hasta el día antes de anularlo. */
export function claseDeLaAnulacion(evento: Pick<EventoParaRegla, 'nombre' | 'datos'>): ClaseDeAnulacion {
  const datos = evento.datos as DatosDeLaAnulacion;
  const devuelto = datos.motivo === 'devuelto_a_la_bandeja' || datos.volvioALaBandeja === true;
  const sinContar = sinInverso(datos) || reabiertoSinInverso(evento.nombre, datos);
  const olvidado = sinContar || devuelto || desligado(evento.nombre, datos) || datos.anteriorAlInicio === true;
  return RETROACTIVOS.has(evento.nombre) || olvidado ? 'retroactiva' : 'por_fecha';
}

/**
 * La clase de una línea de la partida que quita lo anulado. Reabrir un anticipo es mixto (CT-ORI-r2b): la liquidación se
 * olvida en todos los cortes y solo el movimiento del banco sigue la clase del evento. Sin rol, vale la del evento.
 */
export function claseDeLaLinea(
  evento: Pick<EventoParaRegla, 'nombre' | 'datos'>,
  rol: RolDeCuenta | undefined,
): ClaseDeAnulacion {
  if (evento.nombre.startsWith('planilla.')) return claseDeLaLineaDePlanilla(evento, rol);
  const fueraDelBanco = rol !== undefined && rol !== 'cuenta_bancaria';
  return evento.nombre === REAPERTURA_DE_ANTICIPO && fueraDelBanco ? 'retroactiva' : claseDeLaAnulacion(evento);
}

/**
 * Planilla también es mixta (CT-ORI-p): olvida las provisiones de la planilla anulada; las cuentas que puso el contador
 * van siempre por fecha y solo el banco sin inverso se olvida.
 */
function claseDeLaLineaDePlanilla(
  evento: Pick<EventoParaRegla, 'nombre' | 'datos'>,
  rol: RolDeCuenta | undefined,
): ClaseDeAnulacion {
  if (rol === undefined || rol === 'cuenta_bancaria') return claseDeLaAnulacion(evento);
  const provision = rol.startsWith('provision_') && rol !== 'provision_cuotas_omitidas';
  return provision && evento.nombre === 'planilla.planilla_anulada' ? 'retroactiva' : 'por_fecha';
}

/** Con la que se decide si la apertura trae todavía algo: en Planilla las cuentas del contador van por fecha. */
export const claseQueDecide = (evento: Pick<EventoParaRegla, 'nombre' | 'datos'>): ClaseDeAnulacion =>
  evento.nombre.startsWith('planilla.') ? 'por_fecha' : claseDeLaAnulacion(evento);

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
  'inventarios.entrada_desligada',
  'inventarios.baja_por_facturar_deshecha',
  ...['documento_anulado', 'documento_eliminado', 'pago_anulado', 'retencion_absorbida_anulada'].map(
    (nombre) => `libro-de-compras.${nombre}`,
  ),
  'multimoneda.cierre_cambiario_anulado',
  'produccion.orden_anulada',
  'produccion.actualizacion_anulada',
  'produccion.correccion_de_peso_anulada',
  'cuentas-por-cobrar.venta_anulada',
  'cuentas-por-cobrar.devolucion_de_venta_anulada',
  'cuentas-por-cobrar.devolucion_anulada',
  'cuentas-por-cobrar.cobro_anulado',
  'libro-de-ventas.documento_anulado',
  'libro-de-ventas.documento_eliminado',
  'cuentas-por-cobrar.deposito_de_efectivo_anulado',
  'cuentas-por-cobrar.salida_de_valores_anulada',
  'cuentas-por-cobrar.entrada_de_valores_anulada',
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
