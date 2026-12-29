import type { Rubro } from '../rubros.js';

/** Lo que del cierre importa de una cuenta enlazada. */
export interface CuentaEnlazada {
  id: string;
  rubro: Rubro | null;
  naturaleza: 'deudora' | 'acreedora';
}

export interface EnlacesDelCierre {
  resultadoDelEjercicio: CuentaEnlazada | null;
  resultadosAcumulados: CuentaEnlazada | null;
  ajustes: CuentaEnlazada | null;
  capital: CuentaEnlazada | null;
  retiros: CuentaEnlazada | null;
}

const OBLIGATORIOS = [
  ['resultadoDelEjercicio', 'Resultado del ejercicio', 'resultado_del_ejercicio'],
  ['resultadosAcumulados', 'Resultados acumulados', 'resultados_acumulados'],
  ['ajustes', 'Ajustes de ejercicios anteriores', 'resultados_acumulados'],
] as const;

/**
 * Lo que falta en los enlaces para cerrar el año (§4.2): los tres obligatorios con su rubro, el capital del propietario
 * (opcional) con el suyo, y que capital y retiros no sean la misma cuenta.
 */
export function problemasDeLosEnlaces(enlaces: EnlacesDelCierre): string[] {
  const problemas = OBLIGATORIOS.flatMap(([clave, nombre, rubro]) => {
    const cuenta = enlaces[clave];
    if (!cuenta) return [`Falta la cuenta de «${nombre}».`];
    return cuenta.rubro === rubro ? [] : [`La cuenta de «${nombre}» no tiene el rubro que le corresponde.`];
  });
  const { capital, retiros } = enlaces;
  if (capital && capital.rubro !== 'capital')
    problemas.push('La cuenta de «Capital del propietario» no es de capital.');
  if (capital && retiros && capital.id === retiros.id) problemas.push('Los retiros y el capital usan la misma cuenta.');
  return problemas;
}
