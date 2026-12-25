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

/** Anular un depósito de esa fecha: avisa si hay un ajuste ese día o después. */
export const avisosDelDepositoCambiado = (fecha: string, ajustes: readonly AjusteVigente[]): string[] =>
  avisoDelMasReciente(ajustes.filter((ajuste) => ajuste.fecha >= fecha));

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

/**
 * Corregir la fecha o el total de un depósito. Manda el ajuste más reciente para el que cambia lo que había salido: si
 * ahora había salido más, lo guardado baja; si menos, sube. Si no cambia para ninguno, no hay aviso.
 */
export function avisosDelDepositoCorregido(
  { antes, despues }: { antes: DepositoEnElTiempo; despues: DepositoEnElTiempo },
  ajustes: readonly AjusteVigente[],
): string[] {
  const fecha = ultimaFecha(ajustes.filter((a) => salidoAl(antes, a.fecha) !== salidoAl(despues, a.fecha)));
  if (fecha === null) return [];
  const bajaLoGuardado = salidoAl(despues, fecha) > salidoAl(antes, fecha);
  return [bajaLoGuardado ? avisoDeDepositoYaSalido(fecha) : avisoDeDineroYaContado(fecha)];
}

/** Lo que se depositó antes de un faltante cambiaría lo que ese conteo midió. @throws DepositoAntesDeUnFaltante */
export function exigirSinFaltantePosterior(fecha: string, ajustes: readonly AjusteVigente[]): void {
  const faltante = ultimaFecha(ajustes.filter((ajuste) => ajuste.tipo === 'faltante' && ajuste.fecha > fecha));
  if (faltante !== null) throw new DepositoAntesDeUnFaltante(faltante);
}
