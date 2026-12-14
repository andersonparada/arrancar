/** Lo que decide la fecha contable de una asignación (`diseno-cultivos.md` §3.4, corrección 2). */
export interface EntradaDeFechaDeAsignacion {
  /** La fecha del documento (línea del libro) o del movimiento de Bancos. */
  fechaDelOrigen: string;
  /** La fecha de cierre del ciclo, si ya tiene. */
  cierreDelCiclo: string | null;
  /** El primer día abierto a partir de la fecha (Contabilidad e Inventarios); `null` si la fecha ya está abierta. */
  primerDiaAbierto: string | null;
}

export interface FechaDeAsignacion {
  fecha: string;
  /** Se movió al primer período abierto: la respuesta lo avisa con `fecha_movida_a_periodo_abierto`. */
  movidaAPeriodoAbierto: boolean;
  /** La fecha acotada antes de moverla (la que se habría usado con el período abierto). */
  fechaOriginal: string | null;
}

/**
 * La asignación lleva la fecha de su origen (base de acumulación, NIIF Pymes 2.36 y 13.5), sin pasar de la fecha de
 * cierre del ciclo. Si ese período ya está cerrado, se usa el primer día abierto y se conserva la fecha original.
 */
export function fechaDeAsignacion(entrada: EntradaDeFechaDeAsignacion): FechaDeAsignacion {
  const { fechaDelOrigen, cierreDelCiclo, primerDiaAbierto } = entrada;
  const acotada = cierreDelCiclo !== null && cierreDelCiclo < fechaDelOrigen ? cierreDelCiclo : fechaDelOrigen;
  if (primerDiaAbierto === null || primerDiaAbierto <= acotada) {
    return { fecha: acotada, movidaAPeriodoAbierto: false, fechaOriginal: null };
  }
  return { fecha: primerDiaAbierto, movidaAPeriodoAbierto: true, fechaOriginal: acotada };
}
