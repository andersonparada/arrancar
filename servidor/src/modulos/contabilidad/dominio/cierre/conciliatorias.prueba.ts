import { describe, expect, it } from 'vitest';
import { cuadrarConElMayor, type SaldoDeAuxiliarEnlazado } from './cuadratura.js';
import { corteDeConciliatorias, type Conciliatoria } from './conciliatorias.js';
import { descripcionDeConciliatoria } from './descripcion-de-conciliatoria.js';
import { saldoLegible } from './saldo-legible.js';
import { textoDeConciliatorias } from './texto-de-conciliatorias.js';

const saldo: SaldoDeAuxiliarEnlazado = {
  modulo: 'Cuentas por pagar',
  rol: 'proveedores',
  llave: null,
  montoCentavos: -2_012_200,
  cuentaId: 'proveedores',
};

const factura: Conciliatoria = {
  partidaId: 'p',
  numero: 7,
  descripcion: 'Factura A-1',
  tipo: 'asentada_despues',
  fechaDelHecho: '2026-11-15',
  fecha: '2026-12-01',
  fechaDeAnulacion: null,
  porCuenta: new Map([['proveedores', -11_200]]),
};

const conMayor = (centavos: number) => new Map([['proveedores', centavos]]);

describe('cuadrar con conciliatorias', () => {
  it('lo asentado en otra fecha no es diferencia', () => {
    const { comparadas, diferencias } = cuadrarConElMayor([saldo], conMayor(-2_001_000), [factura]);

    expect(comparadas[0]).toMatchObject({
      diferenciaCentavos: 11_200,
      conciliatoriasCentavos: -11_200,
      sinExplicarCentavos: 0,
    });
    expect(diferencias).toEqual([]);
  });

  it('solo pide explicación lo que sobra', () => {
    const { diferencias } = cuadrarConElMayor([saldo], conMayor(-1_996_000), [factura]);

    expect(diferencias[0]).toMatchObject({ sinExplicarCentavos: 5_000 });
  });

  it('pregunta las anuladas solo en las cuentas de Proveedores', () => {
    const corte = corteDeConciliatorias('2026-11-30', [saldo, { ...saldo, rol: 'cuenta_bancaria', cuentaId: 'b' }]);

    expect(corte.cuentaIds).toEqual(['proveedores', 'b']);
    expect(corte.cuentasDeProveedores).toEqual(['proveedores']);
  });
});

describe('textos del cierre', () => {
  it('dice qué se asentó después y sugiere la provisión', () => {
    expect(textoDeConciliatorias([{ conciliatoria: factura, centavos: -11_200 }], '2026-11-30')).toBe(
      ' Factura A-1 del 15/11/2026, por Q 112.00, se asentó el 01/12/2026 porque noviembre estaba cerrado.' +
        ' Si es importante, registre una provisión al 30/11/2026.',
    );
  });

  it('escribe el saldo por su lado y con separador de miles', () => {
    expect(saldoLegible(-2_001_000)).toBe('acreedor Q 20,010.00');
    expect(saldoLegible(1_000)).toBe('deudor Q 10.00');
    expect(saldoLegible(0)).toBe('Q 0.00');
  });

  it('no muestra la glosa de lo que puede llevar nombres', () => {
    expect(descripcionDeConciliatoria('bancos.movimiento_registrado', 'Cheque 5 a Juan Pérez')).toBe(
      'Movimiento de Bancos',
    );
  });
});
