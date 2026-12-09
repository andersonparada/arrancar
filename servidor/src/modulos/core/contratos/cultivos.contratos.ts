/**
 * Eventos de Cultivos para los demás módulos (`docs/modulos/diseno-cultivos.md` §9.2; ver `core/eventos/bus-eventos.ts`).
 *
 * Cada paso suma los suyos aquí con `declare module`. CU-3 declara los de los jornales. Dinero en centavos enteros.
 */

/** Todos los eventos de Cultivos llevan la empresa, la localidad, el ciclo, su cultivo y clase, y la fecha. */
export interface BaseDeEventoDeCultivos {
  empresaId: string;
  localidadId: string;
  cicloId: string;
  cultivoId: string;
  claseDeCiclo: string;
  fecha: string;
}

/**
 * El costo de los jornales de una labor y su carga laboral. La carga se parte en prestaciones y cuotas patronales
 * porque Contabilidad las acredita a pasivos distintos (§22.1).
 */
export interface DatosDeJornales extends BaseDeEventoDeCultivos {
  laborId: string;
  montoCentavos: number;
  prestacionesCentavos: number;
  cuotasPatronalesCentavos: number;
  cargaLaboralCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Una labor devengó jornales contra «Jornales por pagar» (el pago en Bancos o Caja chica lo cancela). */
    'cultivos.jornales_devengados': DatosDeJornales;
    /** Se anuló la labor: compensa a `jornales_devengados`. */
    'cultivos.jornales_anulados': DatosDeJornales;
  }
}
