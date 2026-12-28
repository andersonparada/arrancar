import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { finDelPeriodoDeLaPrestacion } from './calculo/finiquito/fechas.js';
import { sumarDias } from './periodos-de-planilla.js';

export class PeriodoDeBono14Invalido extends DatoInvalido {
  readonly codigo = 'periodo_de_bono_14_invalido';

  constructor() {
    super('El período del Bono 14 empieza un 1 de julio.');
  }
}

/** @throws PeriodoDeBono14Invalido */
export function exigirPeriodoDeBono14(periodo: string): void {
  if (!periodo.endsWith('-07-01')) throw new PeriodoDeBono14Invalido();
}

export class PeriodoDePrestacionAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_de_prestacion_abierto';

  constructor() {
    super('El período que paga esta planilla todavía no cierra: prepárela desde el día siguiente a su cierre.');
  }
}

/** Con el período abierto se pagaría lo que aún no se ha ganado. @throws PeriodoDePrestacionAbierto */
export function exigirPeriodoCerrado(periodo: string, hoy: string): void {
  if (hoy <= finDelPeriodoDeLaPrestacion(periodo)) throw new PeriodoDePrestacionAbierto();
}

const esFinDeSemana = (fecha: string): boolean => [0, 6].includes(new Date(`${fecha}T00:00:00Z`).getUTCDay());

/** El último día de lunes a viernes hasta el 10 de julio que sigue al período; si ya pasó, hoy (PL-20, abogado 7). */
export function fechaDePagoDelBono14(periodo: string, hoy: string): string {
  let fecha = `${Number(periodo.slice(0, 4)) + 1}-07-10`;
  while (esFinDeSemana(fecha)) fecha = sumarDias(fecha, -1);
  return fecha < hoy ? hoy : fecha;
}
