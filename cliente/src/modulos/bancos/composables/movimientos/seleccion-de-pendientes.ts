import { aCentavos, deCentavos } from '../comunes/centavos';
import { costosAsignados } from './ligas-de-movimiento';
import type { TipoDeMovimiento } from '../conceptos/opciones-de-concepto';
import type { FilaDelReporte } from '../../servicios/movimientos.api';

/** Cuántos movimientos admite una sola clasificación en lote (el servidor rechaza más). */
export const MAXIMO_POR_LOTE = 200;

type Pendiente = Pick<FilaDelReporte, 'id' | 'tipo' | 'monto' | 'puedeReclasificar' | 'anuladoEn'> &
  Partial<Pick<FilaDelReporte, 'ligas'>>;

/**
 * De lo que trajo el reporte, lo que está pendiente: lo que se puede clasificar (sin inversos, transferencias ni saldo
 * inicial) y lo que tiene costos asignados, que se ve aunque todavía no se pueda, para que la lista cuadre con su conteo.
 */
export function pendientesDeClasificar<Fila extends Pendiente>(filas: readonly Fila[]): Fila[] {
  return filas.filter(
    (fila) => !fila.anuladoEn && (fila.puedeReclasificar || costosAsignados(fila.ligas ?? []) !== undefined),
  );
}

/** De los pendientes, los que se pueden marcar. */
export const marcables = <Fila extends Pendiente>(filas: readonly Fila[]): Fila[] =>
  filas.filter((fila) => fila.puedeReclasificar);

/**
 * Ordena por beneficiario (sin él, al final) y, dentro de cada uno, por fecha: así clasificar uno a mano ayuda a
 * sus vecinos, que quedan juntos y con su sugerencia recalculada.
 */
export function ordenadosPorBeneficiario<Fila extends { beneficiario: string | null; fecha: string }>(
  filas: readonly Fila[],
): Fila[] {
  const clave = (fila: Fila): string => (fila.beneficiario ?? '').trim();
  return [...filas].sort((a, b) => {
    if (!clave(a) !== !clave(b)) return clave(a) ? -1 : 1;
    return clave(a).localeCompare(clave(b), 'es', { sensitivity: 'base' }) || a.fecha.localeCompare(b.fecha);
  });
}

/** Marca o desmarca uno; con el tope de un lote lleno, no deja marcar otro (los ya marcados sí se pueden quitar). */
export function conAlternado(seleccion: ReadonlySet<string>, id: string): Set<string> {
  const copia = new Set(seleccion);
  if (copia.has(id)) copia.delete(id);
  else if (copia.size < MAXIMO_POR_LOTE) copia.add(id);
  return copia;
}

/** Si todo lo visible que se puede marcar está marcado. */
export const todosMarcados = (filas: readonly Pendiente[], seleccion: ReadonlySet<string>): boolean => {
  const posibles = marcables(filas);
  return posibles.length > 0 && posibles.every((fila) => seleccion.has(fila.id));
};

/** Marca todo lo visible que se puede (hasta el tope de un lote), o lo desmarca si ya estaba todo marcado. */
export function conTodosAlternados(filas: readonly Pendiente[], seleccion: ReadonlySet<string>): Set<string> {
  if (todosMarcados(filas, seleccion)) return new Set();
  return new Set(
    marcables(filas)
      .slice(0, MAXIMO_POR_LOTE)
      .map((fila) => fila.id),
  );
}

/** Lo que sigue marcado después de recargar: solo lo que todavía se puede marcar. */
export const marcasVigentes = (filas: readonly Pendiente[], seleccion: ReadonlySet<string>): Set<string> =>
  new Set(
    marcables(filas)
      .filter((fila) => seleccion.has(fila.id))
      .map((fila) => fila.id),
  );

export interface ResumenDeSeleccion {
  cantidad: number;
  montoDeEntradas: string;
  montoDeSalidas: string;
}

/** Cuántos hay marcados y cuánto dinero entra y sale entre ellos (en centavos enteros, no en decimales). */
export function resumenDeSeleccion(filas: readonly Pendiente[], seleccion: ReadonlySet<string>): ResumenDeSeleccion {
  const marcadas = filas.filter((fila) => seleccion.has(fila.id));
  const suma = (esEntrada: boolean) =>
    marcadas
      .filter((fila) => (fila.tipo === 'credito') === esEntrada)
      .reduce((total, fila) => total + aCentavos(fila.monto), 0);
  return {
    cantidad: marcadas.length,
    montoDeEntradas: deCentavos(suma(true)),
    montoDeSalidas: deCentavos(suma(false)),
  };
}

/** Los tipos distintos que hay entre lo marcado: de ellos depende qué conceptos se pueden ofrecer. */
export function tiposDeSeleccion(filas: readonly Pendiente[], seleccion: ReadonlySet<string>): TipoDeMovimiento[] {
  return [...new Set(filas.filter((fila) => seleccion.has(fila.id)).map((fila) => fila.tipo))];
}
