/** CT-ORI-m, H6 y H9: cambiar o quitar un enlace no esconde lo que quedó en la cuenta vieja. */
import { describe, expect, it } from 'vitest';
import type { CuentaSinEnlace } from '../../puertos/puertos-de-cierre.js';
import {
  hallazgosDeCuentasEspeciales,
  hallazgosDeCuentasSinEnlace,
  rolesConSaldo,
  type Especiales,
} from './hallazgos-de-cuentas-especiales.js';

const especiales: Especiales = {
  puente: null,
  porRegularizar: 'p2',
  ajustes: null,
  ivaPorRectificar: null,
  retenciones: null,
  salidasPorClasificar: null,
};
const viejas: CuentaSinEnlace[] = [{ cuentaId: 'p1', rol: 'apertura_por_regularizar' }];
const etiquetas = new Map([['p1', '1.0.01 Vieja']]);
const libro = (saldos: Array<[string, number]>, cuentas = viejas) => ({
  especiales,
  viejas: cuentas,
  mayor: new Map(saldos),
  etiquetas,
});

describe('lo pendiente en la cuenta vieja (H9)', () => {
  it('cambiado el enlace, sigue pidiendo motivo con el nombre de la cuenta vieja', () => {
    const [hallazgo, ...resto] = hallazgosDeCuentasEspeciales(libro([['p1', 500_000]]));

    expect(resto).toEqual([]);
    expect(hallazgo).toMatchObject({ codigo: 'apertura_por_regularizar_con_saldo', nivel: 'pide_motivo' });
    expect(hallazgo!.mensaje).toContain('1.0.01 Vieja');
  });

  it('con traslado parcial hay un hallazgo por cuenta', () => {
    const saldos: Array<[string, number]> = [
      ['p1', 200_000],
      ['p2', 300_000],
    ];

    expect(hallazgosDeCuentasEspeciales(libro(saldos))).toHaveLength(2);
  });

  it('los saldos por revertir se miran también en la cuenta vieja', () => {
    const cuentas: CuentaSinEnlace[] = [{ cuentaId: 'a1', rol: 'provision_aguinaldo' }];
    const roles = rolesConSaldo({ ...libro([['a1', -1]], cuentas), porRevertir: new Map() });

    expect([...roles]).toEqual(['provision_aguinaldo']);
  });
});

describe('la cuenta sin enlace que quedó con saldo (H6)', () => {
  const caja: CuentaSinEnlace[] = [{ cuentaId: 'c', rol: 'caja_general_de_planilla' }];
  const avisos = (saldo: number, deBalance = ['c'], yaDichas: string[] = []) =>
    hallazgosDeCuentasSinEnlace({
      ...libro([['c', saldo]], caja),
      etiquetas: new Map([['c', '1.0.03 Caja vieja']]),
      deBalance: new Set(deBalance),
      yaDichas: new Set(yaDichas),
    });

  it('avisa, sin motivo, con el lado del saldo', () => {
    expect(avisos(10_000)).toEqual([
      {
        codigo: 'cuenta_sin_enlace_con_saldo',
        nivel: 'aviso',
        mensaje:
          'La cuenta 1.0.03 Caja vieja ya no está enlazada y quedó con un saldo deudor de Q 100.00. Si corresponde, ' +
          'trasládelo con una partida.',
      },
    ]);
  });

  it('en cero, de resultados o ya dicha con motivo, no avisa', () => {
    expect(avisos(0)).toEqual([]);
    expect(avisos(10_000, [])).toEqual([]);
    expect(avisos(10_000, ['c'], ['c'])).toEqual([]);
  });

  it('las que ya salen con motivo por H9 no se repiten', () => {
    const datos = { ...libro([['p1', 1]]), deBalance: new Set(['p1']), yaDichas: new Set<string>() };

    expect(hallazgosDeCuentasSinEnlace(datos)).toEqual([]);
  });
});

describe('las salidas del dinero guardado por clasificar', () => {
  const motivo = (comprasPagadas: boolean, saldo = 112_000) => {
    const datos = { especiales: { ...especiales, porRegularizar: null, salidasPorClasificar: 's' }, viejas: [] };
    const libroDe = { ...datos, mayor: new Map([['s', saldo]]), etiquetas, comprasPagadas };
    return hallazgosDeCuentasEspeciales(libroDe)[0]!.mensaje;
  };

  it('con las compras ya pagadas no mandan a pasarlas a Proveedores', () => {
    expect(motivo(false)).toContain('va contra Proveedores');
    expect(motivo(true)).toContain('falta clasificar. No lo pase a Proveedores.');
    expect(motivo(true)).not.toContain('contra Proveedores');
    expect(motivo(true, -112_000)).toContain('pago de factura sin su salida del dinero guardado');
  });
});
