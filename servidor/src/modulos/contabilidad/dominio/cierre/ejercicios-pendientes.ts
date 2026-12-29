import type { ClaveDePeriodo, EstadoDePeriodo } from '../periodo.js';

type PeriodoConEstado = ClaveDePeriodo & { estado: EstadoDePeriodo };

const el13De = (periodos: readonly PeriodoConEstado[], ejercicio: number) =>
  periodos.find((p) => p.ejercicio === ejercicio && p.mes === 13);

/** El año terminado más antiguo que sigue sin cerrar; `null` si no hay. */
export function ejercicioPorCerrar(datos: {
  periodos: readonly PeriodoConEstado[];
  fechaDeInicio: string;
  hoy: string;
}): number | null {
  const { periodos, fechaDeInicio, hoy } = datos;
  for (let anio = Number(fechaDeInicio.slice(0, 4)); anio < Number(hoy.slice(0, 4)); anio += 1) {
    if ((el13De(periodos, anio)?.estado ?? 'abierto') === 'abierto') return anio;
  }
  return null;
}

/** El año que se puede reabrir: el del último período cerrado, si es el de cierre y no es definitivo. */
export function ejercicioReabrible(
  periodos: readonly PeriodoConEstado[],
  ultimo: ClaveDePeriodo | null,
): number | null {
  if (ultimo?.mes !== 13) return null;
  return el13De(periodos, ultimo.ejercicio)?.estado === 'cerrado' ? ultimo.ejercicio : null;
}
