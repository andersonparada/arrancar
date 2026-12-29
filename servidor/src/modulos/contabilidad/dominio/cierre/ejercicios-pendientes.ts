import type { ClaveDePeriodo, EstadoDePeriodo } from '../periodo.js';
import { EjercicioAnteriorSinCerrar } from './errores-de-ejercicio.js';
import type { HallazgoDeCierre } from './revision-de-cierre.js';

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

interface MesPorCerrar {
  clave: ClaveDePeriodo;
  periodos: readonly PeriodoConEstado[];
  fechaDeInicio: string;
}

/**
 * Diciembre se cierra con el año anterior ya cerrado: así el traslado de un año siempre cae dentro del siguiente.
 * La revisión del mes lo dice como faltante; `null` si nada lo impide.
 */
export function faltaElAnioAnteriorParaDiciembre(datos: MesPorCerrar): EjercicioAnteriorSinCerrar | null {
  const { clave, periodos, fechaDeInicio } = datos;
  if (clave.mes !== 12) return null;
  const anterior = ejercicioPorCerrar({ periodos, fechaDeInicio, hoy: `${clave.ejercicio}-01-01` });
  return anterior === null ? null : new EjercicioAnteriorSinCerrar(anterior);
}

/** @throws EjercicioAnteriorSinCerrar */
export function exigirElAnioAnteriorParaDiciembre(datos: MesPorCerrar): void {
  const faltante = faltaElAnioAnteriorParaDiciembre(datos);
  if (faltante) throw faltante;
}

/** Enero se puede cerrar con diciembre anterior abierto, con aviso: el corte de proveedores se hace en esas semanas. */
export function hallazgoDeDiciembreAbierto(datos: {
  clave: ClaveDePeriodo;
  periodos: readonly PeriodoConEstado[];
  fechaDeInicio: string;
}): HallazgoDeCierre[] {
  const { clave, periodos, fechaDeInicio } = datos;
  const anterior = clave.ejercicio - 1;
  if (clave.mes !== 1 || `${anterior}-12-31` < fechaDeInicio) return [];
  const diciembre = periodos.find((p) => p.ejercicio === anterior && p.mes === 12);
  if (diciembre && diciembre.estado !== 'abierto') return [];
  const mensaje = `Diciembre de ${anterior} sigue abierto. Puede cerrar enero; no olvide el corte de proveedores de ${anterior}.`;
  return [{ codigo: 'diciembre_anterior_abierto', nivel: 'aviso', mensaje }];
}
