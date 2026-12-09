import { describe, expect, it } from 'vitest';
import { liquidacionesDelMes, type HechoDeLiquidacion } from './liquidaciones-del-mes.js';

const RANGO = { desde: '2026-05-01', hasta: '2026-05-31' };

const hecho = (cambios: Partial<HechoDeLiquidacion> = {}): HechoDeLiquidacion => ({
  documentoId: 'd1',
  clase: 'pago',
  montoCentavos: 10000,
  enQuetzalesCentavos: 77000,
  cuentaAlInicio: false,
  cuentaAlFinal: true,
  desde: '2026-05-10',
  hasta: null,
  ...cambios,
});

describe('liquidacionesDelMes', () => {
  it('una fila que empieza a contar en el mes rebaja con su fecha, monto y quetzales', () => {
    expect(liquidacionesDelMes([hecho()], { rango: RANGO, nacioEnElMes: false })).toEqual([
      { fecha: '2026-05-10', montoCentavos: 10000, enQuetzalesCentavos: 77000, clase: 'pago' },
    ]);
  });

  it('lo que ya contaba al inicio y sigue contando no es del mes', () => {
    const antiguo = hecho({ cuentaAlInicio: true, desde: '2026-04-20' });

    expect(liquidacionesDelMes([antiguo], { rango: RANGO, nacioEnElMes: false })).toEqual([]);
  });

  it('un pago anulado en el mes reabre la partida: monto y quetzales negativos, con fecha del primer día del mes', () => {
    const anulado = hecho({ cuentaAlInicio: true, cuentaAlFinal: false, desde: '2026-04-20', hasta: '2026-05-12' });

    expect(liquidacionesDelMes([anulado], { rango: RANGO, nacioEnElMes: false })).toEqual([
      { fecha: '2026-05-01', montoCentavos: -10000, enQuetzalesCentavos: -77000, clase: 'pago' },
    ]);
  });

  it('lo que nació y se anuló dentro del mes no deja rastro', () => {
    const efimero = hecho({ cuentaAlInicio: false, cuentaAlFinal: false, hasta: '2026-05-12' });

    expect(liquidacionesDelMes([efimero], { rango: RANGO, nacioEnElMes: false })).toEqual([]);
    expect(liquidacionesDelMes([efimero], { rango: RANGO, nacioEnElMes: true })).toEqual([]);
  });

  it('si el documento nació en el mes cuenta todo lo que cuenta al final, aunque ya contara al inicio', () => {
    const previo = hecho({ cuentaAlInicio: true });

    expect(liquidacionesDelMes([previo], { rango: RANGO, nacioEnElMes: true })).toHaveLength(1);
  });

  it('una fecha fuera del mes se lleva al borde del mes', () => {
    const adelantado = hecho({ desde: '2026-06-05' });
    const atrasado = hecho({ desde: '2026-03-05' });

    const [a] = liquidacionesDelMes([adelantado], { rango: RANGO, nacioEnElMes: false });
    const [b] = liquidacionesDelMes([atrasado], { rango: RANGO, nacioEnElMes: false });

    expect(a!.fecha).toBe('2026-05-31');
    expect(b!.fecha).toBe('2026-05-01');
  });

  it('la reapertura va antes que el pago sustituto aunque llegue después', () => {
    const sustituto = hecho({ desde: '2026-05-08' });
    const anulado = hecho({ cuentaAlInicio: true, cuentaAlFinal: false, desde: '2026-04-20', hasta: '2026-05-10' });

    const liquidaciones = liquidacionesDelMes([sustituto, anulado], { rango: RANGO, nacioEnElMes: false });

    expect(liquidaciones.map(({ fecha, montoCentavos }) => [fecha, montoCentavos])).toEqual([
      ['2026-05-01', -10000],
      ['2026-05-08', 10000],
    ]);
  });

  it('una anulación sin fecha cae al primer día del mes y conserva la clase', () => {
    const sinFecha = hecho({ clase: 'ajuste', cuentaAlInicio: true, cuentaAlFinal: false, hasta: null });

    expect(liquidacionesDelMes([sinFecha], { rango: RANGO, nacioEnElMes: false })[0]).toMatchObject({
      fecha: '2026-05-01',
      clase: 'ajuste',
    });
  });
});
