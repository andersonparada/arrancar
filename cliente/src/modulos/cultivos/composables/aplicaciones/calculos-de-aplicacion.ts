import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { FactoresDeSuperficie } from '../superficie/edicion-de-superficie';

/** Los m² de una hectárea. */
const METROS_POR_HECTAREA = 10_000;

/** Los m² que mide una manzana con los factores de la empresa. */
export const metrosPorManzana = (factores: FactoresDeSuperficie): number =>
  factores.varasCuadradasPorManzana * factores.metrosPorVara ** 2;

/** La cifra escrita como número; vacío o inválido es `null`. */
export function numeroDeCantidad(texto: string | number): number | null {
  const valor = Number(sinMiles(String(texto).trim()));
  return String(texto).trim() !== '' && Number.isFinite(valor) && valor > 0 ? valor : null;
}

/** Lo que se aplica en cada manzana tratada; `null` si falta la cantidad o el área. Solo para mostrar mientras se escribe. */
export function dosisPorManzana(cantidad: string | number, areaM2: number | null, factores: FactoresDeSuperficie) {
  const unidades = numeroDeCantidad(cantidad);
  if (unidades === null || areaM2 === null || areaM2 <= 0) return null;
  return unidades / (areaM2 / metrosPorManzana(factores));
}

/** La dosis recomendada de la ficha del insumo (por hectárea) expresada por manzana. */
export function recomendadaPorManzana(porHectarea: string | null, factores: FactoresDeSuperficie): number | null {
  const valor = porHectarea === null ? null : numeroDeCantidad(porHectarea);
  return valor === null ? null : (valor * metrosPorManzana(factores)) / METROS_POR_HECTAREA;
}

/** El día `dias` después de `fecha` (`AAAA-MM-DD`). */
export function sumarDias(fecha: string, dias: number): string {
  const resultado = new Date(`${fecha}T00:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado.toISOString().slice(0, 10);
}

/** Hasta cuándo no se cosecha: la mayor fecha más sus días de carencia; `null` si ningún insumo tiene carencia. */
export function carenciaHasta(fecha: string, diasPorInsumo: ReadonlyArray<number | null>): string | null {
  const fechas = diasPorInsumo.flatMap((dias) => (dias === null || dias <= 0 ? [] : [sumarDias(fecha, dias)]));
  return fechas.length ? fechas.reduce((mayor, actual) => (actual > mayor ? actual : mayor)) : null;
}
