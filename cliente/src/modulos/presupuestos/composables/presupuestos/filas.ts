import { MEDIDAS } from './medidas';
import { sumar } from './montos';
import type { Renglon } from '../../servicios/presupuestos.api';
import type { MedidaDeRubro } from '../../servicios/rubros.api';

/** Una línea de la cuadrícula: un rubro (y su detalle) con lo de cada mes, a lo sumo un renglón por mes. */
export interface Fila {
  clave: string;
  rubroId: string;
  rubroNombre: string;
  mide: MedidaDeRubro;
  descripcion: string | null;
  mesesParaPagar: number;
  celdas: Record<string, Renglon | undefined>;
}

export interface Seccion {
  mide: MedidaDeRubro;
  filas: Fila[];
  totalPorMes: Record<string, string>;
  total: string;
}

const grupoDe = (r: Renglon) => `${r.rubroId}|${r.descripcion ?? ''}|${r.mesesParaPagar}`;

function filaNueva(renglon: Renglon, numero: number): Fila {
  const { rubroId, rubroNombre, mide, descripcion, mesesParaPagar } = renglon;
  const clave = `${grupoDe(renglon)}|${numero}`;
  return { clave, rubroId, rubroNombre, mide, descripcion, mesesParaPagar, celdas: {} };
}

/** Si dos renglones iguales caen en el mismo mes, el segundo abre otra línea: así cada casilla es un renglón. */
export function filasDe(renglones: readonly Renglon[]): Fila[] {
  const grupos = new Map<string, Fila[]>();
  for (const renglon of renglones) {
    const filas = grupos.get(grupoDe(renglon)) ?? [];
    let fila = filas.find((candidata) => !candidata.celdas[renglon.mes]);
    if (!fila) filas.push((fila = filaNueva(renglon, filas.length)));
    fila.celdas[renglon.mes] = renglon;
    grupos.set(grupoDe(renglon), filas);
  }
  const porNombre = (a: Fila, b: Fila) =>
    a.rubroNombre.localeCompare(b.rubroNombre, 'es') || (a.descripcion ?? '').localeCompare(b.descripcion ?? '', 'es');
  return [...grupos.values()].flat().sort(porNombre);
}

export const renglonesDe = (fila: Fila): Renglon[] =>
  Object.values(fila.celdas)
    .filter((renglon): renglon is Renglon => !!renglon)
    .sort((a, b) => a.mes.localeCompare(b.mes));

/** Entró con el presupuesto ya aprobado (original en cero): así no se confunde con la línea de siempre. */
export const agregadoDespues = (r: Renglon): boolean => Number(r.monto) === 0 && Number(r.montoVigente) > 0;

/** Lo que distingue a una línea de otra del mismo rubro. */
export const detalleDeFila = (fila: Fila): string =>
  [fila.descripcion, renglonesDe(fila).some(agregadoDespues) ? 'Agregado después de aprobar' : null]
    .filter(Boolean)
    .join(' · ');

export const totalDeFila = (fila: Fila): string => sumar(renglonesDe(fila).map((r) => r.montoVigente));

function seccionDe(mide: MedidaDeRubro, filas: Fila[]): Seccion {
  const renglones = filas.flatMap(renglonesDe);
  const meses = [...new Set(renglones.map((r) => r.mes))];
  const delMes = (mes: string) => sumar(renglones.filter((r) => r.mes === mes).map((r) => r.montoVigente));
  const totalPorMes = Object.fromEntries(meses.map((mes) => [mes, delMes(mes)]));
  return { mide, filas, totalPorMes, total: sumar(renglones.map((r) => r.montoVigente)) };
}

/** Las filas separadas por lo que miden; solo las secciones que tienen algo. */
export function seccionesDe(renglones: readonly Renglon[]): Seccion[] {
  const filas = filasDe(renglones);
  return MEDIDAS.map((mide) =>
    seccionDe(
      mide,
      filas.filter((fila) => fila.mide === mide),
    ),
  ).filter((seccion) => seccion.filas.length > 0);
}
