import type { ErrorEsperado } from '../../../core/compartido/dominio/errores.js';
import type { ClaveDePeriodo, EstadoDePeriodo } from '../periodo.js';
import {
  AperturaSinArmarParaCerrar,
  EjercicioAnteriorSinCerrar,
  EjercicioSinTerminar,
  EjercicioYaCerrado,
  FaltanEnlacesDelCierre,
  MesesSinCerrar,
  PartidasDelCierreSinContabilizar,
} from './errores-de-ejercicio.js';
import { mesesHasta } from './calendario-de-cierre.js';

export interface SituacionDelEjercicio {
  ejercicio: number;
  fechaDeInicio: string;
  hoy: string;
  periodos: readonly (ClaveDePeriodo & { estado: EstadoDePeriodo })[];
  aperturaArmada: boolean;
  partidasDelCierreSinContabilizar: number;
  problemasDeEnlaces: readonly string[];
}

/** Sin fila, el período está abierto: los meses nacen al necesitarlos. */
const estaAbierto = (periodos: SituacionDelEjercicio['periodos'], { ejercicio, mes }: ClaveDePeriodo) =>
  (periodos.find((p) => p.ejercicio === ejercicio && p.mes === mes)?.estado ?? 'abierto') === 'abierto';

function anioAnteriorAbierto({ ejercicio, fechaDeInicio, periodos }: SituacionDelEjercicio): number | null {
  for (let anio = Number(fechaDeInicio.slice(0, 4)); anio < ejercicio; anio += 1) {
    if (estaAbierto(periodos, { ejercicio: anio, mes: 13 })) return anio;
  }
  return null;
}

function delCalendario(situacion: SituacionDelEjercicio): ErrorEsperado[] {
  const { ejercicio, fechaDeInicio, hoy, periodos } = situacion;
  const faltantes: ErrorEsperado[] = [];
  if (hoy <= `${ejercicio}-12-31`) faltantes.push(new EjercicioSinTerminar(ejercicio));
  const anterior = anioAnteriorAbierto(situacion);
  if (anterior !== null) faltantes.push(new EjercicioAnteriorSinCerrar(anterior));
  const meses = mesesHasta({ ejercicio, mes: 12 }, fechaDeInicio).filter((clave) => estaAbierto(periodos, clave));
  if (meses.length > 0) faltantes.push(new MesesSinCerrar(meses));
  return faltantes;
}

/**
 * Lo que impide cerrar el año, en el orden en que se dice (cierre anual §4.2). Un año ya cerrado no tiene más que decir.
 * @throws PeriodoAnteriorAlInicio si el año es anterior a la contabilidad.
 */
export function faltantesDelEjercicio(situacion: SituacionDelEjercicio): ErrorEsperado[] {
  const { ejercicio, periodos, aperturaArmada, partidasDelCierreSinContabilizar: borradores } = situacion;
  mesesHasta({ ejercicio, mes: 13 }, situacion.fechaDeInicio);
  if (!estaAbierto(periodos, { ejercicio, mes: 13 })) return [new EjercicioYaCerrado(ejercicio)];
  const faltantes = delCalendario(situacion);
  if (!aperturaArmada) faltantes.push(new AperturaSinArmarParaCerrar());
  if (borradores > 0) faltantes.push(new PartidasDelCierreSinContabilizar(borradores));
  if (situacion.problemasDeEnlaces.length > 0) faltantes.push(new FaltanEnlacesDelCierre(situacion.problemasDeEnlaces));
  return faltantes;
}
