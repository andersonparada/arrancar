import type { ContextoDeCalculo } from './contexto.js';
import type { ConfiguracionDeCalculo, EmpresaDeCalculo, ParametrosDeCalculo, TrabajadorDeCalculo } from './entrada.js';
import { porcentajeDe } from './dinero.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';

/**
 * Lo que las cuotas del IGSS consultan: el motor ordinario y el finiquito arman cada uno el suyo (el finiquito no tiene
 * períodos, tramos ni novedades de días).
 */
export interface ContextoDeCuotas {
  entrada: {
    trabajador: Pick<TrabajadorDeCalculo, 'afiliadoIgss'>;
    empresa: EmpresaDeCalculo;
    parametros: Pick<ParametrosDeCalculo, 'igssLaboralPct' | 'igssPatronalPct' | 'irtraPct' | 'intecapPct'>;
    configuracion: Pick<ConfiguracionDeCalculo, 'cuotasOmitidas'>;
  };
  conceptoDeSistema: ContextoDeCalculo['conceptoDeSistema'];
}

/** ¿Se retiene y se paga el IGSS? Solo si la persona está afiliada y la empresa está inscrita o en trámite (D22-19). */
export function cotizaAlIgss(contexto: ContextoDeCuotas): boolean {
  const { trabajador, empresa } = contexto.entrada;
  return trabajador.afiliadoIgss && empresa.estadoDeInscripcion !== 'no_inscrita';
}

/** La cuota laboral: la tasa vigente por la base de seguridad social; con la empresa no inscrita no se retiene (retención indebida). */
export function calcularIgssLaboral(contexto: ContextoDeCuotas, base: number): LineaCalculada | null {
  if (!cotizaAlIgss(contexto) || base <= 0) return null;
  const { igssLaboralPct } = contexto.entrada.parametros;
  const monto = porcentajeDe(base, igssLaboralPct);
  return lineaDe(contexto.conceptoDeSistema('igss_laboral'), { monto, origen: 'sistema', base, valor: igssLaboralPct });
}

/** Una línea de sistema que es un porcentaje de la base de seguridad social. */
function aporte(contexto: ContextoDeCuotas, clave: string, tasa: { porcentaje: string; base: number }): LineaCalculada {
  const { porcentaje, base } = tasa;
  const monto = porcentajeDe(base, porcentaje);
  return lineaDe(contexto.conceptoDeSistema(clave), { monto, origen: 'sistema', base, valor: porcentaje });
}

/** Los aportes del patrono sobre la misma base: IGSS patronal y, si la empresa los paga, IRTRA e INTECAP. */
export function calcularAportesPatronales(contexto: ContextoDeCuotas, base: number): LineaCalculada[] {
  if (!cotizaAlIgss(contexto) || base <= 0) return [];
  const { parametros } = contexto.entrada;
  const { aplicaIrtra, aplicaIntecap } = contexto.entrada.empresa;
  const lineas = [aporte(contexto, 'igss_patronal', { porcentaje: parametros.igssPatronalPct, base })];
  if (aplicaIrtra) lineas.push(aporte(contexto, 'irtra', { porcentaje: parametros.irtraPct, base }));
  if (aplicaIntecap) lineas.push(aporte(contexto, 'intecap', { porcentaje: parametros.intecapPct, base }));
  return lineas;
}

/**
 * Las cuotas que no se cotizaron (C16): si la empresa eligió provisionarlas, cada mes se acumula lo que habría sido la
 * cuota patronal, la laboral no retenida y, si la empresa los paga, IRTRA e INTECAP, contra un gasto no deducible. Solo con quien no cotiza.
 */
export function calcularCuotasOmitidas(contexto: ContextoDeCuotas, base: number): LineaCalculada | null {
  if (cotizaAlIgss(contexto) || base <= 0 || contexto.entrada.configuracion.cuotasOmitidas !== 'provisionar') {
    return null;
  }
  const { parametros, empresa } = contexto.entrada;
  const monto = montoDeCuotasOmitidas(parametros, { ...empresa, base });
  if (monto <= 0) return null;
  return lineaDe(contexto.conceptoDeSistema('provision_cuotas_omitidas'), { monto, origen: 'sistema', base });
}

/**
 * Lo que habría sido la cuota laboral, la patronal y, si la empresa los paga, IRTRA e INTECAP sobre una base, en
 * centavos: cada cuota se redondea sola. Lo usan la provisión de cada recibo (C16) y la contingencia laboral para decir
 * lo mismo.
 */
export function montoDeCuotasOmitidas(
  parametros: Pick<ParametrosDeCalculo, 'igssLaboralPct' | 'igssPatronalPct' | 'irtraPct' | 'intecapPct'>,
  { base, aplicaIrtra, aplicaIntecap }: { base: number; aplicaIrtra: boolean; aplicaIntecap: boolean },
): number {
  const porcentajes = [parametros.igssLaboralPct, parametros.igssPatronalPct];
  if (aplicaIrtra) porcentajes.push(parametros.irtraPct);
  if (aplicaIntecap) porcentajes.push(parametros.intecapPct);
  return porcentajes.reduce((suma, porcentaje) => suma + porcentajeDe(base, porcentaje), 0);
}
