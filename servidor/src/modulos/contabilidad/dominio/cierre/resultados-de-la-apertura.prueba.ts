import { describe, expect, it } from 'vitest';
import { avisoDeResultados } from './resultados-de-la-apertura.js';

const nada = { hayVentasOGastos: false, hayResultadoDelEjercicio: false };
const conDetalle = { ...nada, hayVentasOGastos: true };
const enUnaCifra = { ...nada, hayResultadoDelEjercicio: true };

describe('el aviso de resultados de la apertura', () => {
  it('a mitad de año sin resultados pide las ventas y gastos de lo que va del año', () => {
    expect(avisoDeResultados('2026-02-01', nada)).toEqual({
      codigo: 'apertura_sin_resultados',
      mensaje:
        'La contabilidad empieza el 1 de febrero y la apertura no trae ventas ni gastos de enero. Si la empresa ya ' +
        'trabajaba en enero, agréguelos: sin ellos, la ganancia del año saldrá incompleta. Si empezó a trabajar ese ' +
        'día, no haga nada.',
    });
  });

  it('nombra varios meses y los primeros días de enero', () => {
    expect(avisoDeResultados('2026-04-01', nada)?.mensaje).toContain('trabajaba entre enero y marzo');
    expect(avisoDeResultados('2026-01-15', nada)?.mensaje).toContain('gastos de los primeros días de enero');
  });

  it('a mitad de año con la ganancia en una cifra pide el detalle', () => {
    expect(avisoDeResultados('2026-02-01', enUnaCifra)).toMatchObject({ codigo: 'apertura_resultado_en_una_cifra' });
  });

  it('a mitad de año con ventas y gastos no avisa', () => {
    expect(avisoDeResultados('2026-02-01', conDetalle)).toBeNull();
  });

  it('el 1 de enero avisa solo si trae ventas o gastos', () => {
    expect(avisoDeResultados('2026-01-01', conDetalle)).toMatchObject({
      codigo: 'apertura_con_resultados_del_anio_anterior',
    });
    expect(avisoDeResultados('2026-01-01', nada)).toBeNull();
  });

  it('el 1 de enero con la ganancia del año anterior sin acumular pide pasarla a Resultados acumulados', () => {
    expect(avisoDeResultados('2026-01-01', enUnaCifra)).toMatchObject({
      codigo: 'apertura_con_ganancia_del_anio_anterior',
    });
  });
});
