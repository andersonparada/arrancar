/**
 * «Pagar con recargo» (PL-ASU, §6.7): el día de descanso o asueto ya está pagado y las horas trabajadas se pagan además con
 * 50 % más (CT arts. 121 y 128). La hora es la mayor entre lo ganado ese día con sus labores (lo producido, a destajo), la
 * del jornal o sueldo pactado y la mínima; así a destajo sale lo producido más su mitad. Lo que se suma al día va encima.
 */
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { TarifaOrdinaria } from './pago-aparte.js';
import { DIA_ENTERO, separarHoras } from './partes-del-dia.js';

export interface LaborDelRecargo {
  forma: 'dia' | 'hora' | 'destajo';
  seSumaAlDia: boolean;
  /** Diezmilésimas de día. */
  parte: number;
  /** Centésimas; nulas fuera de su forma. */
  horas: number | null;
  cantidad: number | null;
  /** Quetzales; nulo cuando la labor por día paga el jornal de la persona. */
  precio: string | null;
  precioPendiente: boolean;
}

export interface DiaConRecargo {
  labores: readonly LaborDelRecargo[];
  /** Diezmilésimas de día que vino. */
  parte: number;
  conSueldo: boolean;
  /** La hora del jornal o sueldo pactado; nula a destajo. */
  jornal: TarifaOrdinaria | null;
  /** La hora del salario mínimo de la fecha; nula si no se sabe. */
  minimo: TarifaOrdinaria | null;
  /** Centésimas de las horas de su jornada. */
  jornada: number;
  /** Centésimas de las horas que se pagan. */
  horas: number;
  /** Las que salen de lo anotado, con las extra que no esperan en otra revisión; sin lo escrito por la oficina. */
  horasAnotadas: number;
}

const sumar = (lista: readonly number[]) => lista.reduce((a, b) => a + b, 0);

/** Centavos por hora. */
const porHora = (tarifa: TarifaOrdinaria | null): number => (tarifa ? (tarifa.centavos * 100) / tarifa.horas : 0);

/** A quien tiene sueldo, sus labores ya van en él salvo las que se suman al día. */
const cuenta = ({ conSueldo }: DiaConRecargo, labor: LaborDelRecargo) => labor.seSumaAlDia || !conSueldo;

/** ¿A una labor que se paga le falta el precio, la cantidad o el jornal de la persona? */
export function faltaUnDatoParaElRecargo(dia: DiaConRecargo): boolean {
  return dia.labores.some(
    (labor) =>
      cuenta(dia, labor) &&
      (labor.precioPendiente ||
        (labor.forma === 'destajo' && labor.cantidad === null) ||
        (labor.precio === null && dia.jornal === null)),
  );
}

/** La labor por día: su parte al precio de la labor o, sin él, al jornal de la persona. */
function valorDelDia({ parte }: LaborDelRecargo, precio: number | null, { jornal, jornada }: DiaConRecargo): number {
  return (parte * (precio ?? (porHora(jornal) * jornada) / 100)) / DIA_ENTERO;
}

/** Lo que la labor vale a su precio ordinario, en centavos. */
function valorDe(labor: LaborDelRecargo, dia: DiaConRecargo): number {
  const precio = labor.precio === null ? null : aCentavos(labor.precio);
  if (labor.forma === 'destajo') return ((labor.cantidad ?? 0) * (precio ?? 0)) / 100;
  if (labor.forma === 'hora') return ((labor.horas ?? 0) * (precio ?? porHora(dia.jornal))) / 100;
  return valorDelDia(labor, precio, dia);
}

/**
 * Lo que de las labores se paga aquí: de cada labor por hora, sus ordinarias y las extra que no esperan en otra revisión,
 * en su orden. `horas`: las que hacen la jornada en la parte que vino, más esas extra de las labores.
 */
function loQueSePagaAqui({ labores, jornada, parte, horasAnotadas }: DiaConRecargo) {
  const ordinarias = Math.round((jornada * parte) / DIA_ENTERO);
  const partidas = separarHoras(labores, jornada);
  let libres = Math.max(0, horasAnotadas - ordinarias);
  let horas = ordinarias;
  const recortadas = labores.map((labor, i) => {
    if (labor.forma !== 'hora') return labor;
    const extra = Math.min(partidas.extras[i]!, libres);
    libres -= extra;
    horas += extra;
    return { ...labor, horas: partidas.ordinarias[i]! + extra };
  });
  return { labores: recortadas, horas };
}

/** Lo ganado ese día a precio ordinario por cada hora, sin lo que se suma al día. */
function horaDeLoGanado(dia: DiaConRecargo): number {
  if (dia.conSueldo) return 0;
  const aqui = loQueSePagaAqui(dia);
  const delDia = aqui.labores.filter((labor) => !labor.seSumaAlDia);
  const sinLabor = Math.max(0, dia.parte - sumar(delDia.map(({ parte }) => parte)));
  const jornalDelResto = (porHora(dia.jornal) * dia.jornada * sinLabor) / (100 * DIA_ENTERO);
  const valor = sumar(delDia.map((labor) => valorDe(labor, dia))) + jornalDelResto;
  // Lo producido ya es de todo el tiempo trabajado; lo demás se reparte en las horas que de verdad se pagan aquí.
  const deDestajo = delDia.some(({ forma }) => forma === 'destajo');
  return (valor * 100) / (deDestajo ? dia.horas : Math.max(1, aqui.horas));
}

/** El precio de la hora sin recargo, en quetzales con cuatro decimales; nulo si no hay con qué saberlo. */
export function horaParaElRecargo(dia: DiaConRecargo): string | null {
  const sumadas = loQueSePagaAqui(dia).labores.filter((labor) => labor.seSumaAlDia);
  const encima = (sumar(sumadas.map((labor) => valorDe(labor, dia))) * 100) / dia.horas;
  const centavos = Math.max(horaDeLoGanado(dia), porHora(dia.jornal), porHora(dia.minimo)) + encima;
  return centavos > 0 ? (centavos / 100).toFixed(4) : null;
}

/** Centavos de tantas horas (centésimas) con el 50 % más de la ley: para el costo estimado. */
export function importeConRecargo(precio: string, horas: number): number {
  return Math.round((Number(precio) * horas * 3) / 2);
}
