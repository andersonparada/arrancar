import type { Periodo } from '../../periodos-de-planilla.js';
import type { Fraccion } from '../fraccion.js';
import type { AvisoDeRecibo } from '../salida.js';
import { sumarMeses } from './fechas.js';
import { sumaEnLaVentana, type BaseDelHistorial } from './promedios.js';
import { saldoQueCubre } from './saldo-inicial.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

/**
 * Lo que solo vale para quien gana comisión (dictamen laboral DET-5B): a quien no la gana nada de esto le cambia una
 * cifra ni le agrega un aviso.
 */
const conComision = (recibo: ReciboHistorico): boolean => (recibo.comision ?? 0) > 0;

export const ganaComision = ({ soloComision, historial, delFiniquito = [] }: EntradaDeFiniquito): boolean =>
  soloComision === true || historial.some(conComision) || delFiniquito.some(conComision);

/** La parte de lo anotado en el finiquito que cae en la ventana. */
export const sumaDelFiniquito = (
  entrada: EntradaDeFiniquito,
  { ventana, base }: { ventana: Periodo; base: BaseDelHistorial },
): Fraccion => sumaEnLaVentana(entrada.delFiniquito ?? [], { ventana, base, cadena: entrada.cadena });

const primerDiaConRecibo = ({ historial }: EntradaDeFiniquito): string | undefined =>
  historial.map(({ desde }) => desde).sort()[0];

/**
 * Sin saldo inicial, quien gana comisión y solo tiene recibos de una parte de la ventana se promedia con los meses con
 * datos: dividir lo de unos meses entre todos pagaría de menos.
 */
export function ventanaConDatos(entrada: EntradaDeFiniquito, ventana: Periodo): Periodo {
  if (!ganaComision(entrada) || saldoQueCubre(entrada) !== null) return ventana;
  const primero = primerDiaConRecibo(entrada);
  if (primero === undefined || primero <= ventana.desde || primero > ventana.hasta) return ventana;
  return { desde: primero, hasta: ventana.hasta };
}

/** Los meses calendario (`AAAA-MM`) que toca un rango. */
function mesesDe({ desde, hasta }: Periodo): string[] {
  const meses: string[] = [];
  for (let mes = `${desde.slice(0, 7)}-01`; mes <= hasta; mes = sumarMeses(mes, 1)) meses.push(mes.slice(0, 7));
  return meses;
}

const NOMBRES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const nombreDeMes = (mes: string): string => `${NOMBRES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;

const aviso = (codigo: string, detalle: string | null = null): AvisoDeRecibo => ({ codigo, detalle });

/** Los meses con recibos que no tienen ninguna comisión: puede ser cero u olvido. */
function mesesSinComision(entrada: EntradaDeFiniquito, ventana: Periodo): string[] {
  const recibos = [...entrada.historial, ...(entrada.delFiniquito ?? [])];
  const conDatos = new Set(recibos.map(({ hasta }) => hasta.slice(0, 7)));
  const comisionados = new Set(recibos.filter(conComision).map(({ hasta }) => hasta.slice(0, 7)));
  return mesesDe(ventana).filter((mes) => conDatos.has(mes) && !comisionados.has(mes));
}

/** Cuántos meses de un rango tienen recibos y cuántos son. */
function cobertura(entrada: EntradaDeFiniquito, ventana: Periodo): { con: number; de: number } {
  const primero = primerDiaConRecibo(entrada);
  const de = mesesDe(ventana).length;
  if (primero === undefined || primero > ventana.hasta) return { con: 0, de };
  return { con: primero <= ventana.desde ? de : mesesDe({ desde: primero, hasta: ventana.hasta }).length, de };
}

/** Quien ingresó en el mismo mes en que sale: lo anotado en el finiquito es toda su historia. */
const loAnotadoEsTodaSuHistoria = ({ antiguedadDesde, fechaDeFin, delFiniquito = [] }: EntradaDeFiniquito): boolean =>
  delFiniquito.length > 0 && antiguedadDesde.slice(0, 7) === fechaDeFin.slice(0, 7);

/** Sin recibos ni saldo inicial no hay historia: una comisión anotada en el finiquito no la da (dictamen §4). */
function avisoDeLaHistoria(entrada: EntradaDeFiniquito, ventana: Periodo): AvisoDeRecibo[] {
  if (saldoQueCubre(entrada) !== null) return [aviso('comision_saldo_inicial')];
  const { con, de } = cobertura(entrada, ventana);
  if (con === 0) {
    if (loAnotadoEsTodaSuHistoria(entrada)) return [];
    return [aviso(entrada.soloComision === true ? 'comision_sin_historia' : 'comision_sin_historia_con_sueldo')];
  }
  return con < de ? [aviso('comision_historia_parcial', `${con} de ${de}`)] : [];
}

/** Lo que hay que revisar de la historia de comisiones en la ventana (la nominal, sin recortar por falta de datos). */
export function avisosDeComisionDeLaVentana(entrada: EntradaDeFiniquito, ventana: Periodo): AvisoDeRecibo[] {
  if (!ganaComision(entrada)) return [];
  const vacios = mesesSinComision(entrada, ventana);
  const sinComision =
    vacios.length === 0 ? [] : [aviso('comision_meses_sin_comision', vacios.map(nombreDeMes).join(', '))];
  return [...avisoDeLaHistoria(entrada, ventana), ...sinComision];
}

/**
 * De los últimos seis meses (la base de la indemnización, CT art. 82), cuántos faltan en el sistema. Quien ingresó
 * después no tiene historia faltante.
 */
export function mesesQueFaltanParaLaIndemnizacion(entrada: EntradaDeFiniquito): number {
  const seisAtras = sumarMeses(entrada.fechaDeFin, -6);
  const desde = seisAtras > entrada.antiguedadDesde ? seisAtras : entrada.antiguedadDesde;
  const primero = primerDiaConRecibo(entrada);
  if (saldoQueCubre(entrada) !== null || (primero !== undefined && primero <= desde)) return 0;
  const conDatos = primero === undefined ? 0 : mesesDe({ desde: primero, hasta: entrada.fechaDeFin }).length;
  return Math.max(0, 6 - conDatos);
}
