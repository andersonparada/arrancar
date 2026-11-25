import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Todavía no hay ningún mes de depreciación cerrado: los reportes con fecha de corte no tienen de dónde salir. */
export class SinMesCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'reporte_sin_mes_cerrado';

  constructor() {
    super('Todavía no hay ningún mes de depreciación cerrado: cierre un mes para ver este reporte.');
  }
}

/** Se pidió un mes que no está cerrado: sus cuotas todavía no existen (o se reabrieron). */
export class CorteSinCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'reporte_corte_sin_cerrar';

  constructor(periodo: string, ultimoCerrado: string) {
    super(`El mes ${periodo.slice(0, 7)} no está cerrado: el último mes cerrado es ${ultimoCerrado.slice(0, 7)}.`, {
      periodo,
      ultimoCerrado,
    });
  }
}

/** El rango de fechas del reporte termina antes de empezar. */
export class RangoDeReporteInvalido extends DatoInvalido {
  readonly codigo = 'reporte_rango_invalido';

  constructor() {
    super('La fecha inicial no puede ser posterior a la final.');
  }
}
