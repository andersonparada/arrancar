import { describe, expect, it } from 'vitest';
import type { CobroDelPeriodo } from './cobro-del-periodo.js';
import { armarCobrosRealizados } from './cobros-realizados.js';

const enero = { desde: '2026-01-01', hasta: '2026-01-31', clase: 'todas' as const };

const cobro = (cambios: Partial<CobroDelPeriodo>): CobroDelPeriodo => ({
  ...{ id: crypto.randomUUID(), clienteId: 'c1', clienteNombre: 'Ana', nit: null },
  ...{ fecha: '2026-01-10', numero: '1', clase: 'formal', forma: 'deposito', medio: 'transferencia' },
  ...{ cuentaBancariaId: 'b1', cuentaBancaria: 'Monetaria', montoCentavos: 500, retenidoCentavos: 0 },
  ...{ aplicadoFormalCentavos: 500, aplicadoControlCentavos: 0, devueltoCentavos: 0 },
  ...{ devueltoDeChequesFormalCentavos: 0, devueltoDeChequesControlCentavos: 0 },
  ...{ fechaDeBaja: null, estado: 'vigente', motivoDeBaja: null },
  ...{ motivo: null, documentos: null, registradoPor: null },
  ...cambios,
});

const apertura = (cambios: Partial<CobroDelPeriodo> = {}) =>
  cobro({
    ...{ forma: 'cuenta_de_apertura', medio: null, cuentaBancariaId: null, cuentaBancaria: null },
    ...{ montoCentavos: 1100, aplicadoFormalCentavos: 1100 },
    ...cambios,
  });

describe('lo aplicado a la cuenta de apertura', () => {
  it('no es cobrado: no suma en ningún total y va en su sección', () => {
    const reporte = armarCobrosRealizados([cobro({}), apertura()], enero);
    expect(reporte.cobros).toHaveLength(1);
    expect(reporte.totales).toMatchObject({ cobradoCentavos: 500, aplicadoFormalCentavos: 500 });
    expect(reporte.totales.porForma).toEqual([{ concepto: 'deposito', montoCentavos: 500 }]);
    expect(reporte.totales.porMedio).toEqual([{ concepto: 'transferencia', montoCentavos: 500 }]);
    expect(reporte.apertura).toMatchObject({ totalCentavos: 1100, enOtraClaseCentavos: null });
  });

  it('forma, medio y cuenta no la limitan, y lo dice', () => {
    const reporte = armarCobrosRealizados([cobro({}), apertura()], { ...enero, cuentaBancariaId: 'b1' });
    expect(reporte.excluidoCentavos).toBe(0);
    expect(reporte.apertura!.totalCentavos).toBe(1100);
    expect(reporte.apertura!.notas).toContain('No la limitan los filtros de forma, medio ni cuenta.');
  });

  it('el filtro de clase suma su parte y dice cuánto quedó en la otra', () => {
    const reporte = armarCobrosRealizados([apertura()], { ...enero, clase: 'control' });
    expect(reporte.apertura).toMatchObject({ filas: [], totalCentavos: 0, enOtraClaseCentavos: 1100 });
  });

  it('lo anulado dentro del período sale sin sumar; lo anulado después sigue contando', () => {
    const anulada = (fechaDeBaja: string) => apertura({ estado: 'anulado', fechaDeBaja });
    const dentro = armarCobrosRealizados([anulada('2026-01-20')], enero);
    expect(dentro.apertura).toMatchObject({ totalCentavos: 0, filas: [{ suma: false }] });
    expect(dentro.anulados).toEqual([]);
    const despues = armarCobrosRealizados([anulada('2026-02-10')], enero);
    expect(despues.apertura).toMatchObject({ totalCentavos: 1100, filas: [{ suma: true }] });
  });

  it('sin aplicaciones ni anulaciones de esa forma no hay sección', () => {
    expect(armarCobrosRealizados([cobro({})], enero).apertura).toBeNull();
  });
});
