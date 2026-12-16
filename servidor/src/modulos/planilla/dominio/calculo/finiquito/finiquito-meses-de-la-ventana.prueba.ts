import { describe, expect, it } from 'vitest';
import { sumarDias } from '../../periodos-de-planilla.js';
import { calcularFiniquito } from './finiquito.js';
import { diasDelRango, mesesDelRango } from './fechas.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

/** Un jornal de Q100 por día calendario (10,000 centavos): cada recibo vale 10,000 por los días que cubre. */
const POR_DIA = 10_000;

/** Recibos contiguos de `dias` días cada uno, de `desde` a `hasta`, con el mismo pago por día calendario. */
function recibosDe(rango: { desde: string; hasta: string }, dias: number): ReciboHistorico[] {
  const recibos: ReciboHistorico[] = [];
  for (let desde = rango.desde; desde <= rango.hasta; desde = sumarDias(desde, dias)) {
    const hasta = sumarDias(desde, dias - 1);
    const base = diasDelRango({ desde, hasta }) * POR_DIA;
    recibos.push({ desde, hasta, baseOrdinaria: base, baseVacaciones: base });
  }
  return recibos;
}

function entrada(datos: {
  fechaDeFin: string;
  antiguedadDesde: string;
  meses: number;
  dias: number;
}): EntradaDeFiniquito {
  return {
    fechaDeFin: datos.fechaDeFin,
    antiguedadDesde: datos.antiguedadDesde,
    prestaciones: ['vacaciones'],
    salarioMensualVigente: null,
    salariosPorFecha: [],
    historial: recibosDe({ desde: sumarDias(datos.antiguedadDesde, 0), hasta: datos.fechaDeFin }, datos.dias),
    pagos: [],
    goces: [],
    provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
    configuracion: {
      baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
      periodoAnterior: 'ventana_o_historial',
      divisorAnual: 365,
      mesesDelPromedioDeVacaciones: datos.meses,
    },
    cifras: {
      aguinaldoPct: '100.0000',
      bono14Pct: '100.0000',
      vacacionesDiasPorAnio: '15.0000',
      periodosAnterioresMaximos: '2.0000',
    },
  };
}

const diarioDe = (e: EntradaDeFiniquito): number =>
  calcularFiniquito(e).computos.find(({ prestacion }) => prestacion === 'vacaciones')?.salarioUsado ?? -1;

describe('mesesDelRango: meses aniversario hacia atrás desde la fecha de fin (CT art. 134)', () => {
  it('con fin a mitad de mes, la ventana del 16-12 al 15-03 son exactamente 3 meses', () => {
    expect(mesesDelRango({ desde: '2025-12-16', hasta: '2026-03-15' })).toEqual({ num: 3n, den: 1n });
  });

  it('con fin a fin de mes cuenta los meses calendario', () => {
    expect(mesesDelRango({ desde: '2026-05-01', hasta: '2026-07-31' })).toEqual({ num: 3n, den: 1n });
  });

  it('el mes de ingreso vale sus días ÷ 30: entró el 10-01 y sale el 15-03 son 2.2 meses', () => {
    expect(mesesDelRango({ desde: '2026-01-10', hasta: '2026-03-15' })).toEqual({ num: 11n, den: 5n });
  });
});

describe('finiquito: el diario de las vacaciones con fin a mitad de mes', () => {
  it('un jornalero de pago semanal con fin el 15-03 da exactamente Σ ÷ 3 ÷ 30 (90 días de pago)', () => {
    const jornalero = entrada({ fechaDeFin: '2026-03-15', antiguedadDesde: '2025-09-01', meses: 3, dias: 7 });
    expect(diarioDe(jornalero)).toBe(10_000);
  });

  it('un jornalero de pago quincenal con fin el 15-03 da lo mismo', () => {
    const jornalero = entrada({ fechaDeFin: '2026-03-15', antiguedadDesde: '2025-09-01', meses: 3, dias: 15 });
    expect(diarioDe(jornalero)).toBe(10_000);
  });

  it('con la antigüedad que recorta la ventana (entró el 10-01 y sale el 15-03) divide entre 2.2 meses', () => {
    const jornalero = entrada({ fechaDeFin: '2026-03-15', antiguedadDesde: '2026-01-10', meses: 3, dias: 1 });
    // 65 días a Q100 = Q6,500 entre 2.2 meses y entre 30 = Q98.4848…
    expect(diarioDe(jornalero)).toBe(9_848);
  });

  it('una ventana de 12 meses con fin a mitad de mes son exactamente 12 meses', () => {
    const jornalero = entrada({ fechaDeFin: '2026-06-15', antiguedadDesde: '2024-01-01', meses: 12, dias: 7 });
    // 365 días a Q100 = Q36,500 entre 12 meses y entre 30 = Q101.3888…
    expect(diarioDe(jornalero)).toBe(10_139);
  });

  it('las bajas a fin de mes siguen igual: 3 meses exactos', () => {
    const jornalero = entrada({ fechaDeFin: '2026-07-31', antiguedadDesde: '2025-09-01', meses: 3, dias: 7 });
    // 92 días a Q100 = Q9,200 entre 3 meses y entre 30 = Q102.2222…
    expect(diarioDe(jornalero)).toBe(10_222);
  });
});
