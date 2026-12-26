import type { DependenciasDeDias } from './dependencias-de-dias.js';

function recordar<A, R>(leer: (argumento: A) => Promise<R>): (argumento: A) => Promise<R> {
  const leidos = new Map<string, Promise<R>>();
  return (argumento) => {
    const clave = JSON.stringify(argumento);
    const leido = leidos.get(clave) ?? leer(argumento);
    leidos.set(clave, leido);
    return leido;
  };
}

/**
 * Las mismas dependencias, leyendo una sola vez los asuetos de ley y las fiestas locales: al guardar se preguntan dos
 * veces (la propuesta y el pago) y no cambian en la transacción. Vale solo para una operación.
 */
export function conElCalendarioRecordado<T extends DependenciasDeDias>(dependencias: T): T {
  const { calendario, fiestas } = dependencias;
  return {
    ...dependencias,
    calendario: { asuetosDelAnio: recordar((anio: number) => calendario.asuetosDelAnio(anio)) },
    fiestas: { activasDe: recordar((ids: string[]) => fiestas.activasDe(ids)) },
  };
}
