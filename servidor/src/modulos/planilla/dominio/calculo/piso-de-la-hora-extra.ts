import type { Convencion } from './calendario-de-calculo.js';
import { centavosDeTexto, deCentavosEnteros } from './dinero.js';
import type { CondicionDeCalculo } from './entrada.js';
import { aEntero, entre, esMenor, fraccion, por, type Fraccion } from './fraccion.js';
import { horasDeLaJornada, salarioHora } from './tarifas.js';

/** En jornada parcial, la hora mínima es la de la jornada completa (PL-DIA §4.5). */
const HORAS_DE_LA_HORA_MINIMA_EN_PARCIAL = 8;

export interface TarifaDeHora {
  /** El precio en quetzales que se anota en la línea; nulo cuando sale del salario pactado. */
  texto: string | null;
  centavos: Fraccion;
}

export interface ReferenciaDeLaHora {
  condicion: CondicionDeCalculo;
  /** Salario mínimo diario de la fecha, en centavos; nulo si no se sabe. */
  minimoDiario: number | null;
  convencion: Convencion;
}

/** Centavos exactos como quetzales con cuatro decimales, para anotar el precio que se usó. */
export function textoDePrecio(centavos: Fraccion): string {
  const diezmilesimas = aEntero(por(centavos, fraccion(100)));
  return `${Math.trunc(diezmilesimas / 10_000)}.${String(diezmilesimas % 10_000).padStart(4, '0')}`;
}

function horaMinima({ condicion, minimoDiario }: ReferenciaDeLaHora): Fraccion | null {
  if (minimoDiario === null) return null;
  const horas =
    condicion.jornada === 'parcial' ? fraccion(HORAS_DE_LA_HORA_MINIMA_EN_PARCIAL) : horasDeLaJornada(condicion);
  return entre(deCentavosEnteros(minimoDiario), horas);
}

const supera = (nueva: Fraccion | null, actual: TarifaDeHora | null): nueva is Fraccion =>
  nueva !== null && (actual === null || esMenor(actual.centavos, nueva));

/**
 * La base de una hora extra: la mayor entre el precio pactado (de la labor, la condición o el concepto), la hora del jornal
 * o sueldo y la hora mínima de la fecha (CT art. 121; PL-DIA §4.5). `null` si ninguna se sabe.
 */
export function baseDeLaHoraExtra(pactado: string | null, referencia: ReferenciaDeLaHora): TarifaDeHora | null {
  let base: TarifaDeHora | null = pactado === null ? null : { texto: pactado, centavos: centavosDeTexto(pactado) };
  const delSalario = salarioHora(referencia.condicion, referencia.convencion);
  if (supera(delSalario, base))
    base = { texto: pactado === null ? null : textoDePrecio(delSalario), centavos: delSalario };
  const minima = horaMinima(referencia);
  if (supera(minima, base)) base = { texto: textoDePrecio(minima), centavos: minima };
  return base;
}
