import { describe, expect, it } from 'vitest';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';
import { ReglaDeCierreCambiarioAnulado, ReglaDeCierreCambiarioRegistrado } from './multimoneda-cierre.js';

const linea = (cambios: Record<string, unknown> = {}) => ({
  modulo: 'bancos',
  recurso: 'bancos.cuentas',
  registroId: 'banco-usd',
  moneda: 'USD',
  naturaleza: 'cuenta_bancaria',
  rol: 'cuenta_bancaria',
  llave: 'banco-usd',
  cuentaBancariaId: 'banco-usd',
  proveedorId: null,
  realizado: false,
  diferencialCentavos: 12_000,
  ...cambios,
});

const registrar = (lineas: object[]) =>
  new ReglaDeCierreCambiarioRegistrado().planear(
    evento('multimoneda.cierre_cambiario_registrado', {
      empresaId: 'e',
      cierreId: 'cierre-1',
      mes: '2026-05-01',
      fechaDeCorte: '2026-05-31',
      lineas,
    }),
  );

describe('el cierre cambiario', () => {
  it('una ganancia no realizada de una cuenta bancaria sube la cuenta contra su diferencial', () => {
    const plan = registrar([linea()]);

    expect(plan).toMatchObject({
      partida: {
        fechaDelHecho: '2026-05-31',
        origen: { modulo: 'multimoneda.cierres-cambiarios', documentoId: 'cierre-1' },
      },
    });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-usd', cuentaBancariaId: 'banco-usd', debe: 12_000 },
      { rol: 'diferencial_no_realizado_ganancia', haber: 12_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it.each([
    [true, 12_000, 'diferencial_realizado_ganancia'],
    [true, -12_000, 'diferencial_realizado_perdida'],
    [false, -12_000, 'diferencial_no_realizado_perdida'],
  ])('realizado %s con diferencial %s va a %s', (realizado, diferencialCentavos, rol) => {
    const lineas = lineasDe(registrar([linea({ realizado, diferencialCentavos })]));

    expect(lineas[1]).toMatchObject({ rol });
  });

  it('una pérdida de una cuenta por pagar sube el pasivo: Proveedores al Haber y la pérdida al Debe', () => {
    const plan = registrar([
      linea({
        rol: 'proveedores',
        llave: null,
        cuentaBancariaId: null,
        proveedorId: 'prov-1',
        diferencialCentavos: -5_000,
      }),
    ]);

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'proveedores', proveedorId: 'prov-1', haber: 5_000 },
      { rol: 'diferencial_no_realizado_perdida', debe: 5_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('sin diferencial no hay partida', () => {
    expect(registrar([linea({ diferencialCentavos: 0 })])).toEqual({
      tipo: 'sin_partida',
      fechaDelHecho: '2026-05-31',
    });
  });

  it('anular el cierre cancela su partida, con veto si el mes ya cerró', () => {
    const plan = new ReglaDeCierreCambiarioAnulado().planear(
      evento('multimoneda.cierre_cambiario_anulado', {
        empresaId: 'e',
        cierreId: 'cierre-1',
        mes: '2026-05-01',
        fecha: '2026-06-02',
      }),
    );

    expect(plan).toMatchObject({
      cancelacion: {
        fechaDelHecho: '2026-06-02',
        origen: { documentoId: 'cierre-1' },
        cancelacion: { forma: 'cancelar', sinVeto: false },
      },
    });
  });
});
