/**
 * Qué pasa con el efectivo sin caja que se anota, o se deshace, con la fecha de un ajuste vigente o antes (§24 del
 * diseño del dinero guardado). Se rechaza solo lo que duplicaría un ingreso o cambiaría lo que midió un faltante; lo
 * demás entra con un aviso, sin montos.
 */
import { DepositoAntesDeUnFaltante, DineroYaAnotadoComoSobrante } from './errores-de-conteos.js';
import { fechaEscrita } from './fecha-escrita.js';
import type { TipoDeAjusteDeConteo } from './tipos-de-ajuste.js';

export interface AjusteVigente {
  tipo: TipoDeAjusteDeConteo;
  /** La del conteo. */
  fecha: string;
  /** Cuándo se anotó el ajuste. */
  creadoEn: Date;
}

export const avisoDeDineroYaContado = (fecha: string): string =>
  `El ${fechaEscrita(fecha)} se contó el dinero y se anotó un ajuste. Si este dinero ya estaba en lo contado, o ya se ` +
  'había gastado, anote hoy una salida por ese monto o pídala a quien lleva el dinero guardado. Si está aparte y no se ' +
  'contó, no haga nada.';

/** Un depósito baja lo guardado: si ya no estaba en lo contado, una salida lo bajaría dos veces. */
export const avisoDeDepositoYaSalido = (fecha: string): string =>
  `El ${fechaEscrita(fecha)} se contó el dinero y se anotó un ajuste. Si este depósito ya había salido antes de contar, ` +
  'pida que anulen ese ajuste y cuenten de nuevo.';

export const AVISO_DEL_SOBRANTE_DEL_DIA =
  'Ese día se anotó un sobrante. Si este dinero es el mismo, pida que anulen el ajuste y cuenten de nuevo. Si es una ' +
  'venta o un cobro nuevo, no haga nada.';

const ultimaFecha = (ajustes: readonly AjusteVigente[]): string | null =>
  ajustes
    .map(({ fecha }) => fecha)
    .sort()
    .at(-1) ?? null;

const avisoDelMasReciente = (ajustes: readonly AjusteVigente[]): string[] => {
  const fecha = ultimaFecha(ajustes);
  return fecha === null ? [] : [avisoDeDineroYaContado(fecha)];
};

/**
 * Una venta o un cobro en efectivo con esa fecha.
 * @returns los avisos que le tocan.
 * @throws DineroYaAnotadoComoSobrante si es anterior a un sobrante: su dinero ya está en él.
 */
export function avisosDelDineroRecibido(fecha: string, ajustes: readonly AjusteVigente[]): string[] {
  const sobrantes = ajustes.filter(({ tipo }) => tipo === 'sobrante');
  if (sobrantes.some((sobrante) => sobrante.fecha > fecha)) throw new DineroYaAnotadoComoSobrante();
  const posteriores = ajustes.filter((ajuste) => ajuste.fecha > fecha);
  const delMismoDia = sobrantes.some((sobrante) => sobrante.fecha === fecha) ? [AVISO_DEL_SOBRANTE_DEL_DIA] : [];
  return [...avisoDelMasReciente(posteriores), ...delMismoDia];
}

/** Un ajuste hecho antes de anotar el depósito no pudo tomarlo en cuenta. */
const loTomoEnCuenta = (ajuste: AjusteVigente, anotadoEn: Date): boolean => ajuste.creadoEn > anotadoEn;

/** Anular un depósito: avisa si un ajuste de ese día o posterior lo tomó en cuenta. */
export const avisosDelDepositoCambiado = (
  { fecha, anotadoEn }: { fecha: string; anotadoEn: Date },
  ajustes: readonly AjusteVigente[],
): string[] => avisoDelMasReciente(ajustes.filter((a) => a.fecha >= fecha && loTomoEnCuenta(a, anotadoEn)));

/**
 * Un depósito nuevo con fecha anterior a un conteo ajustado (respuesta de `contador-guatemala`). El faltante no cuenta:
 * ese depósito se rechaza.
 */
export function avisosDelDepositoNuevo(fecha: string, ajustes: readonly AjusteVigente[]): string[] {
  const posterior = ultimaFecha(ajustes.filter((ajuste) => ajuste.tipo !== 'faltante' && ajuste.fecha > fecha));
  return posterior === null ? [] : [avisoDeDepositoYaSalido(posterior)];
}

/** La fecha y el total de un depósito, para saber cuánto había salido a la fecha de un conteo. */
export interface DepositoEnElTiempo {
  fecha: string;
  totalCentavos: number;
}

const salidoAl = (deposito: DepositoEnElTiempo, fecha: string): number =>
  deposito.fecha <= fecha ? deposito.totalCentavos : 0;

/** Un depósito antes y después de corregirlo, y cuándo se anotó el original. */
export interface CorreccionEnElTiempo {
  antes: DepositoEnElTiempo;
  despues: DepositoEnElTiempo;
  anotadoEn: Date;
}

/**
 * Cuánto más (o menos) había salido a la fecha del conteo. Si el ajuste no tomó en cuenta el depósito, solo importa que
 * ahora quede con fecha anterior al conteo, como uno nuevo.
 */
function cambioEnLoSalido({ antes, despues, anotadoEn }: CorreccionEnElTiempo, ajuste: AjusteVigente): number {
  if (loTomoEnCuenta(ajuste, anotadoEn)) return salidoAl(despues, ajuste.fecha) - salidoAl(antes, ajuste.fecha);
  return despues.fecha < ajuste.fecha ? despues.totalCentavos : 0;
}

const porAntiguedad = (uno: AjusteVigente, otro: AjusteVigente): number =>
  uno.fecha.localeCompare(otro.fecha) || uno.creadoEn.getTime() - otro.creadoEn.getTime();

/**
 * Corregir la fecha o el total de un depósito. Manda el ajuste más reciente para el que cambia lo que había salido: si
 * ahora había salido más, lo guardado baja; si menos, sube. Si no cambia para ninguno, no hay aviso.
 */
export function avisosDelDepositoCorregido(
  correccion: CorreccionEnElTiempo,
  ajustes: readonly AjusteVigente[],
): string[] {
  const ajuste = ajustes
    .filter((a) => cambioEnLoSalido(correccion, a) !== 0)
    .sort(porAntiguedad)
    .at(-1);
  if (ajuste === undefined) return [];
  const bajaLoGuardado = cambioEnLoSalido(correccion, ajuste) > 0;
  return [bajaLoGuardado ? avisoDeDepositoYaSalido(ajuste.fecha) : avisoDeDineroYaContado(ajuste.fecha)];
}

export const avisoDeFaltanteQueEraElPago = (fecha: string): string =>
  `El ${fechaEscrita(fecha)} se contó el dinero y se anotó un ajuste. Si ese faltante era este pago, pida que anulen ` +
  'el ajuste y cuenten de nuevo.';

/**
 * Como el de un depósito, salvo que el dinero entregado el mismo día de un conteo que se ajustó sin tomarlo en cuenta
 * también cuenta: pagar y contar el mismo día es lo normal.
 */
function cambioEnLoPagado(correccion: CorreccionEnElTiempo, ajuste: AjusteVigente): number {
  if (loTomoEnCuenta(ajuste, correccion.anotadoEn)) return cambioEnLoSalido(correccion, ajuste);
  return salidoAl(correccion.despues, ajuste.fecha);
}

/**
 * El día real de un pago de Planilla cambia lo que había salido a la fecha de un faltante ya ajustado: ese dinero puede
 * estar restado dos veces. No bloquea.
 */
export function avisosDelPagoCorregido(correccion: CorreccionEnElTiempo, ajustes: readonly AjusteVigente[]): string[] {
  const afectados = ajustes.filter((a) => a.tipo === 'faltante' && cambioEnLoPagado(correccion, a) !== 0);
  const fecha = ultimaFecha(afectados);
  return fecha === null ? [] : [avisoDeFaltanteQueEraElPago(fecha)];
}

/** Lo que se depositó antes de un faltante cambiaría lo que ese conteo midió. @throws DepositoAntesDeUnFaltante */
export function exigirSinFaltantePosterior(fecha: string, ajustes: readonly AjusteVigente[]): void {
  const faltante = ultimaFecha(ajustes.filter((ajuste) => ajuste.tipo === 'faltante' && ajuste.fecha > fecha));
  if (faltante !== null) throw new DepositoAntesDeUnFaltante(faltante);
}
