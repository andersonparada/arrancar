import { describe, expect, it } from 'vitest';
import type { SaldosDeAuxiliares } from '../../core/contratos/contabilidad.contratos.js';
import { aperturaDeModulo, cuadreDeLaPuente, diaAnterior } from './apertura.js';

const saldos = (lineas: SaldosDeAuxiliares['lineas']): SaldosDeAuxiliares => ({
  nombreDelModulo: 'Bancos',
  lineas,
  pendientes: [],
});

const linea = (montoCentavos: number, etiqueta = 'Monetaria') =>
  ({ rol: 'cuenta_bancaria', llave: 'c-1', terceroId: null, montoCentavos, etiqueta }) as const;

describe('día anterior al inicio', () => {
  it('es el corte de los saldos, también al cruzar mes y año', () => {
    expect(diaAnterior('2026-07-01')).toBe('2026-06-30');
    expect(diaAnterior('2026-01-01')).toBe('2025-12-31');
    expect(diaAnterior('2028-03-01')).toBe('2028-02-29');
  });
});

describe('apertura de un módulo', () => {
  it('un saldo deudor va al Debe y la puente lo cuadra en el Haber', () => {
    const apertura = aperturaDeModulo('bancos', saldos([linea(150_000)]))!;

    expect(apertura.saldoNetoCentavos).toBe(150_000);
    expect(apertura.lineas).toEqual([
      { rol: 'cuenta_bancaria', llave: 'c-1', terceroId: null, debe: 150_000, haber: 0, descripcion: 'Monetaria' },
      {
        rol: 'puente_de_apertura',
        llave: null,
        terceroId: null,
        debe: 0,
        haber: 150_000,
        descripcion: 'Puente de apertura',
      },
    ]);
  });

  it('un saldo acreedor va al Haber y la puente lo cuadra en el Debe', () => {
    const apertura = aperturaDeModulo('bancos', saldos([linea(-2_550)]))!;

    expect(apertura.lineas.map(({ debe, haber }) => [debe, haber])).toEqual([
      [0, 2_550],
      [2_550, 0],
    ]);
  });

  it('descarta los saldos en cero y, si no queda nada, no hay apertura', () => {
    expect(aperturaDeModulo('bancos', saldos([linea(0)]))).toBeNull();
    expect(aperturaDeModulo('bancos', saldos([]))).toBeNull();
    expect(aperturaDeModulo('bancos', saldos([linea(0), linea(1_000, 'Ahorro')]))!.lineas).toHaveLength(2);
  });

  it('sin saldos pero con pendientes conserva el aviso, sin líneas', () => {
    const apertura = aperturaDeModulo('cuentas-por-pagar', {
      ...saldos([]),
      pendientes: ['Hay Q20.00 de retenciones'],
    })!;

    expect(apertura.lineas).toEqual([]);
    expect(apertura.pendientes).toEqual(['Hay Q20.00 de retenciones']);
  });

  it('con deudores y acreedores que se compensan no necesita línea de puente', () => {
    const apertura = aperturaDeModulo('bancos', saldos([linea(1_000), linea(-1_000, 'Sobregiro')]))!;

    expect(apertura.saldoNetoCentavos).toBe(0);
    expect(apertura.lineas).toHaveLength(2);
  });

  it('recorta la descripción a 300 caracteres', () => {
    const apertura = aperturaDeModulo('bancos', saldos([linea(1_000, 'x'.repeat(400))]))!;

    expect(apertura.lineas[0]?.descripcion).toHaveLength(300);
  });

  it('el desglose separa la carga inicial, con la cuenta que quedó en cero y sin la que no tiene nada', () => {
    const apertura = aperturaDeModulo(
      'activos-fijos',
      saldos([
        { ...linea(300_000, 'Vehículos'), cargaInicialCentavos: 250_000 },
        { ...linea(0, 'Obra terminada'), cargaInicialCentavos: 90_000 },
        { ...linea(0, 'Sin nada'), cargaInicialCentavos: 0 },
      ]),
    )!;

    expect(apertura.desglose!.map((c) => [c.etiqueta, c.cargaInicialCentavos, c.totalCentavos])).toEqual([
      ['Vehículos', 250_000, 300_000],
      ['Obra terminada', 90_000, 0],
    ]);
    expect(apertura.lineas).toHaveLength(2);
  });

  it('sin movimientos posteriores o sin separar la carga no hay desglose', () => {
    const igual = aperturaDeModulo('activos-fijos', saldos([{ ...linea(1_000), cargaInicialCentavos: 1_000 }]))!;

    expect(igual.desglose).toBeNull();
    expect(aperturaDeModulo('bancos', saldos([linea(1_000)]))!.desglose).toBeNull();
  });

  it('con todo en cero pero cargado se ve el desglose y no hay partida', () => {
    const apertura = aperturaDeModulo('activos-fijos', saldos([{ ...linea(0), cargaInicialCentavos: 500 }]))!;

    expect(apertura.lineas).toEqual([]);
    expect(apertura.desglose).toHaveLength(1);
  });
});

describe('cuadre de la puente', () => {
  const bancos = aperturaDeModulo('bancos', saldos([linea(150_000)]))!;
  const proveedores = {
    ...aperturaDeModulo('cuentas-por-pagar', saldos([linea(-82_000)]))!,
    nombreDelModulo: 'Cuentas por pagar',
  };

  it('cuadra cuando el contador lleva a la puente lo mismo que los módulos sacaron', () => {
    const cuadre = cuadreDeLaPuente([bancos, proveedores], {
      contador: { existe: true, saldoEnLaPuenteCentavos: 68_000 },
      efectivoContadoCentavos: 0,
    });

    expect(cuadre.deLosModulosCentavos).toBe(68_000);
    expect(cuadre.diferenciaCentavos).toBe(0);
    expect(cuadre.modulos.map(({ modulo }) => modulo)).toEqual(['bancos', 'cuentas-por-pagar']);
  });

  it('sin la partida del contador queda la diferencia de los módulos, al revés', () => {
    const cuadre = cuadreDeLaPuente([bancos], {
      contador: { existe: false, saldoEnLaPuenteCentavos: 0 },
      efectivoContadoCentavos: 0,
    });

    expect(cuadre.diferenciaCentavos).toBe(-150_000);
    expect(cuadre.hayPartidaDelContador).toBe(false);
  });

  it('el efectivo contado el primer día se suma a lo que los módulos sacaron de la puente, una sola vez', () => {
    const cuadre = cuadreDeLaPuente([bancos], {
      contador: { existe: true, saldoEnLaPuenteCentavos: 215_000 },
      efectivoContadoCentavos: 65_000,
    });

    expect(cuadre).toMatchObject({ deLosModulosCentavos: 150_000, diferenciaCentavos: 0 });
  });

  it('sin módulos, efectivo ni partida no hay nada que cuadrar', () => {
    const nada = { contador: { existe: false, saldoEnLaPuenteCentavos: 0 }, efectivoContadoCentavos: 0 };

    expect(cuadreDeLaPuente([], nada).diferenciaCentavos).toBe(0);
  });
});
