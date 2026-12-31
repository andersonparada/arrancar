/**
 * DET-5C: la ventana del promedio (CT art. 134) que cierra en fin de mes son meses calendario completos, en el finiquito y
 * en el goce. Se recorren todos los días de 2027 (no bisiesto) y 2028 (bisiesto).
 */
import { describe, expect, it } from 'vitest';
import { diarioDelGoce } from '../../vacaciones/diario-del-goce.js';
import { sumarDias } from '../../periodos-de-planilla.js';
import { aEntero } from '../fraccion.js';
import { A, finiquito } from './comisiones.soporte.js';
import { diasDelMesDe, diasDelRango, sumarMeses } from './fechas.js';
import { calcularFiniquito } from './finiquito.js';
import { ventanaNominalDeVacaciones } from './salario-de-vacaciones.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

/** Q6,000 al mes, un recibo por mes calendario de 2026 a 2028: Q200 por día. */
const MENSUAL = 600_000;
const DIARIO = 20_000;

const RECIBOS: ReciboHistorico[] = Array.from({ length: 36 }, (_, i) => {
  const desde = sumarMeses('2026-01-01', i);
  const hasta = sumarDias(sumarMeses(desde, 1), -1);
  return { desde, hasta, baseOrdinaria: MENSUAL, baseVacaciones: MENSUAL };
});

const entradaCon = (fechaDeFin: string, meses: number): EntradaDeFiniquito =>
  finiquito(A, {
    fechaDeFin,
    antiguedadDesde: '2020-01-01',
    prestaciones: ['vacaciones'],
    salarioMensualVigente: null,
    soloComision: false,
    historial: RECIBOS,
    pagos: [],
    configuracion: { ...finiquito(A).configuracion, mesesDelPromedioDeVacaciones: meses },
  });

const DIAS = Array.from({ length: 365 + 366 }, (_, i) => sumarDias('2027-01-01', i));
const cierraElMes = (fecha: string): boolean => Number(fecha.slice(8)) === diasDelMesDe(fecha);
const FINES_DE_MES = DIAS.filter(cierraElMes);

const delFiniquito = (entrada: EntradaDeFiniquito) => calcularFiniquito(entrada).computos[0]!;
const delGoce = (entrada: EntradaDeFiniquito) =>
  diarioDelGoce({ entrada, fechas: [{ fecha: entrada.fechaDeFin, piso: null }], conElMayor: false });

describe.each([3, 12])('ventana de %i meses', (meses) => {
  it('que cierra en fin de mes empieza el día 1, en el finiquito y en el goce, con diario de sueldo ÷ 30', () => {
    expect(FINES_DE_MES).toHaveLength(24);
    for (const fin of FINES_DE_MES) {
      const entrada = entradaCon(fin, meses);
      const desde = sumarMeses(`${fin.slice(0, 7)}-01`, 1 - meses);
      const computo = delFiniquito(entrada);
      const goce = delGoce(entrada);

      expect([fin, computo.ventanaDesde, computo.salarioUsado]).toEqual([fin, desde, DIARIO]);
      expect([fin, goce.ventana.desde, aEntero(goce.tramos[0]!.diario)]).toEqual([fin, desde, DIARIO]);
    }
  });

  it('cualquier otro día va de fecha a fecha, y el inicio nunca retrocede al avanzar el fin', () => {
    let anterior = '';
    for (const fin of DIAS) {
      const { desde } = ventanaNominalDeVacaciones(entradaCon(fin, meses));
      const aFecha = sumarDias(sumarMeses(fin, -meses), 1);
      if (!cierraElMes(fin)) expect([fin, desde]).toEqual([fin, aFecha]);
      expect(desde >= anterior, fin).toBe(true);
      expect(diasDelRango({ desde, hasta: fin })).toBeGreaterThanOrEqual(meses === 3 ? 89 : 365);
      anterior = desde;
    }
  });
});

describe('casos que fallaban', () => {
  it.each([
    ['2027-06-30', 3, '2027-04-01'],
    ['2027-09-30', 3, '2027-07-01'],
    ['2027-02-28', 3, '2026-12-01'],
    ['2028-02-29', 3, '2027-12-01'],
    ['2027-02-28', 12, '2026-03-01'],
    ['2028-02-29', 12, '2027-03-01'],
  ])('con fin el %s, %i meses empiezan el %s', (fin, meses, desde) => {
    expect(ventanaNominalDeVacaciones(entradaCon(fin, meses)).desde).toBe(desde);
  });

  it('el ejemplo agrícola del dictamen: 17 días con la ventana abril-junio son Q3,456.67', () => {
    const agricola = finiquito(A, { fechaDeFin: '2026-06-30' });
    const entrada = { ...agricola, configuracion: { ...agricola.configuracion, mesesDelPromedioDeVacaciones: 3 } };
    const fechas = Array.from({ length: 17 }, (_, i) => ({ fecha: sumarDias('2026-08-03', i), piso: null }));

    expect(diarioDelGoce({ entrada, fechas, conElMayor: false }).total).toBe(345_667);
  });
});

describe('DET-5C: los avisos de comisiones sin vacaciones en el finiquito', () => {
  const deComision = (entrada: EntradaDeFiniquito) =>
    calcularFiniquito(entrada)
      .avisos.map(({ codigo }) => codigo)
      .filter((codigo) => codigo.startsWith('comision_'));
  const sinHistoria = { historial: [], soloComision: true, salarioMensualVigente: null };

  it.each(['aguinaldo', 'bono_14'] as const)('salen si paga %s', (prestacion) => {
    expect(deComision(finiquito(A, { ...sinHistoria, prestaciones: [prestacion] }))).toEqual(['comision_sin_historia']);
  });

  it('se mira desde el período en curso: con recibos desde el 1 de julio no falta historia', () => {
    const historial = finiquito(A).historial.slice(12);

    expect(deComision(finiquito(A, { historial, prestaciones: ['aguinaldo', 'bono_14'] }))).toEqual([]);
  });

  it('con pagos de una parte del período, la historia es parcial', () => {
    const historial = finiquito(A).historial.slice(15);

    expect(deComision(finiquito(A, { historial, prestaciones: ['bono_14'] }))).toEqual(['comision_historia_parcial']);
  });

  it('a quien no gana comisión no se le agrega nada', () => {
    const sinComision = { historial: [], prestaciones: ['aguinaldo' as const], soloComision: false };

    expect(deComision(finiquito(A, sinComision))).toEqual([]);
  });
});
