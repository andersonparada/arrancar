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

/** ¿Se paga en especie? El servidor decide después si de verdad se puede devengar. */
export const esEnEspecie = (contrato: Pick<ContratoParaRenta, 'formaDeRenta'>): boolean =>
  contrato.formaDeRenta === 'especie_cantidad' || contrato.formaDeRenta === 'especie_porcentaje';

/** El último mes que puede devengar el contrato: el en curso, o el de su fin o terminación si fue antes. */
function ultimoMes(contrato: ContratoParaRenta, hoy: string): string {
  const fin = [contrato.fechaDeFin, contrato.fechaDeTerminacion].filter((f): f is string => !!f).sort()[0];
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

/** El primer mes de cada período de la periodicidad, contado desde el inicio del contrato; vacío si no se propone por meses. */
function iniciosDePeriodo(contrato: ContratoParaRenta, hoy: string): Array<{ inicio: string; meses: number }> {
  const meses = MESES_POR_PERIODO[contrato.periodicidad ?? ''];
  if (!meses) return [];
  const ultimo = ultimoMes(contrato, hoy);
  const periodos: Array<{ inicio: string; meses: number }> = [];
  for (let mes = primerDiaDelMes(contrato.fechaDeInicio); mes <= ultimo; mes = sumarMeses(mes, meses))
    periodos.push({ inicio: mes, meses });
  return periodos;
}

/**
 * Los meses por proponer, del más antiguo al más reciente: el inicio de cada período de la periodicidad que todavía no
 * tiene ninguna renta vigente del contrato. Es solo una sugerencia: el servidor valida cada devengo.
 */
export function mesesPendientes(
  contrato: ContratoParaRenta,
  devengadas: readonly RentaDevengada[],
  hoy: string,
): string[] {
  const vigentes = devengadas.filter((r) => r.contratoId === contrato.id && r.estado === 'vigente' && r.mes);
  return iniciosDePeriodo(contrato, hoy)
    .filter(({ inicio, meses }) => {
      const fin = sumarMeses(inicio, meses);
      return !vigentes.some((renta) => (renta.mes as string) >= inicio && (renta.mes as string) < fin);
    })
    .map(({ inicio }) => inicio);
}
