import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';

/** Cuántos meses dura un período de la renta; las demás periodicidades no se proponen por meses. */
const MESES_POR_PERIODO: Record<string, number> = {
  mensual: 1,
  bimestral: 2,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

/** Lo mínimo de una renta ya devengada para saber qué períodos están cubiertos. */
export interface RentaDevengada {
  contratoId: string | null;
  mes: string | null;
  estado: 'vigente' | 'anulada';
}

/** El primer día del mes de una fecha `AAAA-MM-DD`. */
export const primerDiaDelMes = (fecha: string): string => `${fecha.slice(0, 7)}-01`;

/** El mes (primer día) que queda `cantidad` meses después de otro. */
export function sumarMeses(mes: string, cantidad: number): string {
  const total = Number(mes.slice(0, 4)) * 12 + (Number(mes.slice(5, 7)) - 1) + cantidad;
  const anio = Math.floor(total / 12);
  return `${anio}-${String((total % 12) + 1).padStart(2, '0')}-01`;
}

/** «enero de 2026», con la primera letra en mayúscula. */
export function nombreDelMes(mes: string): string {
  const fecha = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1, 1));
  const texto = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * ¿Se paga en especie y se puede devengar? La parte del dueño en una aparcería no se devenga como costo (el servidor
 * la rechaza), así que no se ofrece. El servidor decide después el resto.
 */
export const esEnEspecie = (contrato: Pick<ContratoParaRenta, 'formaDeRenta' | 'clase'>): boolean =>
  contrato.clase !== 'aparceria' &&
  (contrato.formaDeRenta === 'especie_cantidad' || contrato.formaDeRenta === 'especie_porcentaje');

/**
 * La renta en porcentaje de la cosecha y la de «por cosecha» dependen de la cosecha y no del paso del tiempo: se devengan
 * en un ciclo, no mes por mes.
 */
export const dependeDeLaCosecha = (contrato: Pick<ContratoParaRenta, 'formaDeRenta' | 'periodicidad'>): boolean =>
  contrato.formaDeRenta === 'especie_porcentaje' || contrato.periodicidad === 'por_cosecha';

/**
 * El último día en que rige el contrato, con la regla de Parcelas: la terminación anticipada manda; con prórroga
 * automática no hay fin (sigue rigiendo mientras esté vigente); si no, su fin pactado.
 */
function ultimoDiaDelContrato(contrato: ContratoParaRenta): string | null {
  if (contrato.fechaDeTerminacion) return contrato.fechaDeTerminacion;
  return contrato.prorrogaAutomatica ? null : contrato.fechaDeFin;
}

/** El último mes que puede devengar el contrato: el en curso, o el de su fin o terminación si fue antes. */
function ultimoMes(contrato: ContratoParaRenta, hoy: string): string {
  const fin = ultimoDiaDelContrato(contrato);
  const mesDeFin = fin ? primerDiaDelMes(fin) : null;
  const mesActual = primerDiaDelMes(hoy);
  return mesDeFin && mesDeFin < mesActual ? mesDeFin : mesActual;
}

/** Los meses que el contrato puede devengar, del más reciente al más antiguo. */
export function mesesDelContrato(contrato: ContratoParaRenta, hoy: string): string[] {
  const meses: string[] = [];
  const ultimo = ultimoMes(contrato, hoy);
  for (let mes = primerDiaDelMes(contrato.fechaDeInicio); mes <= ultimo; mes = sumarMeses(mes, 1)) meses.unshift(mes);
  return meses;
}

/** Cuántos meses dura el período de la periodicidad del contrato; 0 si no se propone por meses. */
const mesesDelPeriodo = (contrato: ContratoParaRenta): number => MESES_POR_PERIODO[contrato.periodicidad ?? ''] ?? 0;

/** Los meses entre el inicio del contrato y un mes. */
const mesesDesdeElInicio = (contrato: ContratoParaRenta, mes: string): number =>
  (Number(mes.slice(0, 4)) - Number(contrato.fechaDeInicio.slice(0, 4))) * 12 +
  Number(mes.slice(5, 7)) -
  Number(contrato.fechaDeInicio.slice(5, 7));

/**
 * La cantidad que toca devengar en un mes: la del período repartida en partes iguales entre sus meses (hasta cuatro
 * decimales); el último mes del período absorbe el redondeo. `null` si la periodicidad no es por meses o no hay cantidad.
 */
export function cantidadDelMes(contrato: ContratoParaRenta, mes: string): string | null {
  const meses = dependeDeLaCosecha(contrato) ? 0 : mesesDelPeriodo(contrato);
  const total = /^(\d+)(?:\.(\d{1,4}))?$/.exec((contrato.cantidadPorPeriodo ?? '').trim());
  if (!meses || !total) return null;
  const enteros = BigInt(total[1] + (total[2] ?? '').padEnd(4, '0'));
  const parte = enteros / BigInt(meses);
  const esUltimo = mesesDesdeElInicio(contrato, mes) % meses === meses - 1;
  const valor = esUltimo ? enteros - parte * BigInt(meses - 1) : parte;
  const texto = valor.toString().padStart(5, '0');
  const decimales = texto.slice(-4).replace(/0+$/, '');
  return decimales ? `${texto.slice(0, -4)}.${decimales}` : texto.slice(0, -4);
}

/**
 * Los meses por proponer, del más antiguo al más reciente: cada mes de la periodicidad por meses que todavía no tiene
 * ninguna renta vigente del contrato (la renta se devenga por mes). Es solo una sugerencia: el servidor valida cada devengo.
 */
export function mesesPendientes(
  contrato: ContratoParaRenta,
  devengadas: readonly RentaDevengada[],
  hoy: string,
): string[] {
  if (dependeDeLaCosecha(contrato) || !mesesDelPeriodo(contrato)) return [];
  const hechos = new Set(
    devengadas.filter((r) => r.contratoId === contrato.id && r.estado === 'vigente' && r.mes).map((r) => r.mes),
  );
  return mesesDelContrato(contrato, hoy)
    .filter((mes) => !hechos.has(mes))
    .reverse();
}
