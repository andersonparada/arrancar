import { describe, expect, it } from 'vitest';
import { CATALOGO, conceptoDe, novedadDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { calcularFiniquito } from './finiquito.js';
import { recalcularCuotasDeFiniquito, type DatosDeCuotasDeFiniquito } from './cuotas-de-finiquito.js';
import { lineaDeNovedadDeMonto, reciboDeFiniquito } from './recibo-de-finiquito.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

const CONFIGURACION = {
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  mesesDelPromedioDeVacaciones: 12,
} as const;

const CIFRAS = {
  aguinaldoPct: '100.0000',
  bono14Pct: '100.0000',
  vacacionesDiasPorAnio: '15.0000',
  periodosAnterioresMaximos: '2.0000',
};

/** Un recibo mensual de Q3,000 por cada mes entre dos meses (`AAAA-MM`), ambos incluidos. */
function recibosMensuales(desde: string, hasta: string): ReciboHistorico[] {
  const indice = (texto: string) => Number(texto.slice(0, 4)) * 12 + Number(texto.slice(5)) - 1;
  return Array.from({ length: indice(hasta) - indice(desde) + 1 }, (_, i) => {
    const total = indice(desde) + i;
    const [anio, mes] = [Math.floor(total / 12), (total % 12) + 1];
    const texto = `${anio}-${String(mes).padStart(2, '0')}`;
    const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
    return { desde: `${texto}-01`, hasta: `${texto}-${ultimo}`, baseOrdinaria: 300_000, baseVacaciones: 300_000 };
  });
}

/** Una persona con Q3,000 mensuales que termina el 2026-03-01 y entró en la fecha indicada, con recibos desde entonces. */
function entradaDeAntiguedad(antiguedadDesde: string, cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  return {
    fechaDeFin: '2026-03-01',
    antiguedadDesde,
    prestaciones: ['vacaciones'],
    salarioMensualVigente: 300_000,
    salariosPorFecha: [],
    historial: recibosMensuales(antiguedadDesde.slice(0, 7), '2026-02'),
    pagos: [],
    goces: [],
    provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
    configuracion: CONFIGURACION,
    cifras: CIFRAS,
    ...cambios,
  };
}

const vacacionesDe = (entrada: EntradaDeFiniquito) =>
  calcularFiniquito(entrada).computos.find(({ prestacion }) => prestacion === 'vacaciones')!;

const codigosDe = (entrada: EntradaDeFiniquito) => calcularFiniquito(entrada).avisos.map(({ codigo }) => codigo);

describe('finiquito: vacaciones de los años completos anteriores', () => {
  it('quien nunca gozó vacaciones cobra los 15 días del año cumplido y la parte del año en curso', () => {
    const computo = vacacionesDe(entradaDeAntiguedad('2025-03-01'));
    expect(computo.diasPendientesIniciales).toBe('15.00');
    const diario = computo.salarioUsado;
    // 15 días del año ya cumplido más 15/365 de día del año que empieza hoy, al salario diario usado.
    expect(Math.abs(computo.monto - diario * (15 + 15 / 365))).toBeLessThanOrEqual(1);
  });

  it('descuenta de cada año los días gozados en él', () => {
    const entrada = entradaDeAntiguedad('2025-03-01', { goces: [{ hasta: '2025-12-31', dias: '10.00' }] });
    expect(vacacionesDe(entrada).diasPendientesIniciales).toBe('5.00');
  });

  it('un año con todas las vacaciones gozadas no deja días pendientes', () => {
    const entrada = entradaDeAntiguedad('2025-03-01', { goces: [{ hasta: '2025-12-31', dias: '15.00' }] });
    expect(vacacionesDe(entrada).diasPendientesIniciales).toBe('0.00');
  });

  it('reclama solo los 5 últimos años y avisa de los más viejos', () => {
    const entrada = entradaDeAntiguedad('2018-03-01');
    expect(vacacionesDe(entrada).diasPendientesIniciales).toBe('75.00');
    expect(codigosDe(entrada)).toContain('vacaciones_pendientes_mayores_a_5_anios');
  });

  it('sin historial desde el inicio no adivina: avisa para revisar los años anteriores', () => {
    const entrada = entradaDeAntiguedad('2025-03-01', { historial: recibosMensuales('2025-09', '2026-02') });
    expect(vacacionesDe(entrada).diasPendientesIniciales).toBe('0.00');
    expect(codigosDe(entrada)).toContain('vacaciones_de_anios_anteriores_por_revisar');
  });

  it('en el primer año de servicio no hay años anteriores ni aviso', () => {
    const entrada = entradaDeAntiguedad('2025-09-01');
    expect(vacacionesDe(entrada).diasPendientesIniciales).toBe('0.00');
    expect(codigosDe(entrada)).not.toContain('vacaciones_de_anios_anteriores_por_revisar');
  });

  it('avisa de unas vacaciones gozadas sin sus días', () => {
    const entrada = entradaDeAntiguedad('2025-09-01', { goces: [{ hasta: '2025-12-31', dias: '0' }] });
    expect(codigosDe(entrada)).toContain('vacaciones_gozadas_sin_dias');
  });
});

const EMPRESA = { estadoDeInscripcion: 'inscrita', aplicaIrtra: true, aplicaIntecap: true } as const;
const PARAMETROS = { igssLaboralPct: '4.8300', igssPatronalPct: '10.6700', irtraPct: '1.0000', intecapPct: '1.0000' };
const CUOTAS: DatosDeCuotasDeFiniquito = {
  afiliadoIgss: true,
  empresa: EMPRESA,
  parametros: PARAMETROS,
  conceptos: CATALOGO,
};

/** Una novedad de monto de Q100.00 con un concepto que cotiza al IGSS (como un bono de fin de temporada). */
const bonoQueCotiza = () =>
  lineaDeNovedadDeMonto(
    novedadDe({ fecha: '2026-03-01', clase: 'monto', monto: '100.00' }),
    conceptoDe('sueldo_ordinario'),
  );

const montoDe = (recibo: ReturnType<typeof reciboDeFiniquito>, clave: string) =>
  recibo.lineas.find(({ claveDeSistema }) => claveDeSistema === clave)?.monto;

describe('finiquito: cuotas del IGSS sobre lo que cotiza', () => {
  it('retiene la cuota laboral y carga los aportes patronales de una novedad que cotiza', () => {
    const recibo = reciboDeFiniquito({ cuotas: CUOTAS, lineas: [bonoQueCotiza()], avisos: [] });
    expect(recibo.cotizaIgss).toBe(true);
    expect(recibo.bases.seguridadSocial).toBe(10_000);
    expect(montoDe(recibo, 'igss_laboral')).toBe(483);
    expect(montoDe(recibo, 'igss_patronal')).toBe(1_067);
    expect(montoDe(recibo, 'irtra')).toBe(100);
    expect(montoDe(recibo, 'intecap')).toBe(100);
    expect(recibo.neto).toBe(10_000 - 483);
  });

  it('sin IRTRA el finiquito no lo carga', () => {
    const empresa = { ...EMPRESA, aplicaIrtra: false };
    const recibo = reciboDeFiniquito({ cuotas: { ...CUOTAS, empresa }, lineas: [bonoQueCotiza()], avisos: [] });
    expect(montoDe(recibo, 'irtra')).toBeUndefined();
    expect(montoDe(recibo, 'igss_patronal')).toBe(1_067);
    expect(montoDe(recibo, 'intecap')).toBe(100);
  });

  it('el aguinaldo y el Bono 14 no cotizan: sin cuotas', () => {
    const aguinaldo = lineaDe(conceptoDe('aguinaldo'), { monto: 50_000, origen: 'sistema' });
    const recibo = reciboDeFiniquito({ cuotas: CUOTAS, lineas: [aguinaldo], avisos: [] });
    expect(recibo.lineas).toHaveLength(1);
    expect(recibo.bases.seguridadSocial).toBe(0);
  });

  it('las vacaciones compensadas que la empresa marcó como cotizables sí llevan cuotas', () => {
    const afectaciones = { ...conceptoDe('vacaciones_compensadas').afectaciones, afectaSeguridadSocial: true };
    const concepto = conceptoDe('vacaciones_compensadas', { afectaciones });
    const linea = lineaDe(concepto, { monto: 20_000, origen: 'sistema' });
    const recibo = reciboDeFiniquito({ cuotas: CUOTAS, lineas: [linea], avisos: [] });
    expect(montoDe(recibo, 'igss_laboral')).toBe(966);
  });

  it('una persona sin afiliación o con la empresa sin inscribir no retiene ni aporta', () => {
    const sinAfiliar = reciboDeFiniquito({
      cuotas: { ...CUOTAS, afiliadoIgss: false },
      lineas: [bonoQueCotiza()],
      avisos: [],
    });
    expect(sinAfiliar.cotizaIgss).toBe(false);
    expect(sinAfiliar.lineas).toHaveLength(1);
    const empresa = { estadoDeInscripcion: 'no_inscrita', aplicaIrtra: true, aplicaIntecap: true } as const;
    const sinInscribir = reciboDeFiniquito({ cuotas: { ...CUOTAS, empresa }, lineas: [bonoQueCotiza()], avisos: [] });
    expect(sinInscribir.lineas).toHaveLength(1);
  });

  it('al ajustar una línea que cotiza las cuotas se calculan de nuevo con lo que quedó', () => {
    const recibo = reciboDeFiniquito({ cuotas: CUOTAS, lineas: [bonoQueCotiza()], avisos: [] });
    const ajustada = recibo.lineas.map((linea) =>
      linea.origen === 'novedad' ? { ...linea, monto: 20_000, origen: 'ajuste_manual' as const } : linea,
    );
    const recalculo = recalcularCuotasDeFiniquito(CUOTAS, ajustada);
    expect(recalculo.lineas.find(({ claveDeSistema }) => claveDeSistema === 'igss_laboral')?.monto).toBe(966);
    expect(recalculo.lineas.filter(({ claveDeSistema }) => claveDeSistema === 'igss_laboral')).toHaveLength(1);
  });

  it('una cuota ajustada a mano queda fija al recalcular', () => {
    const recibo = reciboDeFiniquito({ cuotas: CUOTAS, lineas: [bonoQueCotiza()], avisos: [] });
    const lineas = recibo.lineas.map((linea) =>
      linea.claveDeSistema === 'igss_laboral' ? { ...linea, monto: 1, origen: 'ajuste_manual' as const } : linea,
    );
    expect(
      recalcularCuotasDeFiniquito(CUOTAS, lineas).lineas.find((l) => l.claveDeSistema === 'igss_laboral')?.monto,
    ).toBe(1);
  });
});
