import { describe, expect, it } from 'vitest';
import { calcularDiferencial } from './calcular-diferencial.js';
import { entrada, partida } from './partidas-de-prueba.soporte.js';
import { sugerirTratoFiscal } from './sugerencia-fiscal.js';

/**
 * Factura de USD 1,000.00 del 10/11 a 7.70 (Q7,700.00): tipos de cierre 7.75 (nov), 7.78 (dic); paga USD 400 el
 * 15/12 a 7.80 (Q3,120.00) y USD 600 el 12/01 a 7.65 (Q4,590.00).
 */
const noviembre = { desde: '2026-11-01', inicio: '7.70', cierre: '7.75' };
const diciembre = { desde: '2026-12-01', inicio: '7.75', cierre: '7.78' };
const enero = { desde: '2027-01-01', inicio: '7.78', cierre: '7.70' };

const pagoDeDiciembre = {
  fecha: '2026-12-15',
  montoCentavos: 40000,
  enQuetzalesCentavos: 312000,
  clase: 'pago',
} as const;
const pagoDeEnero = { fecha: '2027-01-12', montoCentavos: 60000, enQuetzalesCentavos: 459000, clase: 'pago' } as const;

const deDiciembre = () =>
  partida({ saldoAlInicioCentavos: 100000, saldoAlFinalCentavos: 60000, liquidaciones: [pagoDeDiciembre] });
const deEnero = () => partida({ saldoAlInicioCentavos: 60000, saldoAlFinalCentavos: 0, liquidaciones: [pagoDeEnero] });

const unica = (
  metodo: 'acumulativo' | 'reversion',
  datos: Parameters<typeof entrada>[1],
  mes: Parameters<typeof entrada>[2],
) => {
  const [linea] = calcularDiferencial(entrada(metodo, datos, mes));
  return linea!;
};

describe('método B, acumulativo: cuenta por pagar en dólares', () => {
  it('el mes en que nace solo tiene no realizado: valor en libros menos valor al cierre', () => {
    const linea = unica('acumulativo', [partida()], noviembre);

    expect(linea).toMatchObject({ baseEnQuetzalesCentavos: 770000, realizadoCentavos: 0, noRealizadoCentavos: -5000 });
    expect(linea).toMatchObject({ resultadoCentavos: -5000, tipoDeCierre: '7.75', moneda: 'USD' });
  });

  it('con un pago parcial parte del tipo de cierre anterior', () => {
    const linea = unica('acumulativo', [deDiciembre()], diciembre);

    expect(linea.baseEnQuetzalesCentavos).toBe(775000);
    expect(linea.realizadoCentavos).toBe(-2000);
    expect(linea.noRealizadoCentavos).toBe(-1800);
  });

  it('el pago que salda la partida deja el no realizado en cero', () => {
    const linea = unica('acumulativo', [deEnero()], enero);

    expect(linea).toMatchObject({ baseEnQuetzalesCentavos: 466800, realizadoCentavos: 7800, noRealizadoCentavos: 0 });
  });

  it('un mes sin movimientos revalúa el saldo al nuevo tipo', () => {
    const quieta = partida({ saldoAlInicioCentavos: 100000, saldoAlFinalCentavos: 100000 });

    const linea = unica('acumulativo', [quieta], diciembre);

    expect(linea).toMatchObject({ realizadoCentavos: 0, noRealizadoCentavos: -3000 });
  });

  it('dos pagos en el mes se reparten el valor en libros en proporción, sin residuo al saldar', () => {
    const dos = partida({
      saldoAlInicioCentavos: 100000,
      saldoAlFinalCentavos: 0,
      liquidaciones: [
        { fecha: '2026-12-20', montoCentavos: 33333, enQuetzalesCentavos: 260000, clase: 'pago' },
        { fecha: '2026-12-05', montoCentavos: 66667, enQuetzalesCentavos: 520000, clase: 'pago' },
      ],
    });

    const linea = unica('acumulativo', [dos], diciembre);

    expect(linea.realizadoCentavos).toBe(775000 - 780000);
    expect(linea.noRealizadoCentavos).toBe(0);
  });
});

describe('método C, con reversión: cuenta por pagar en dólares', () => {
  it('el mes en que nace calcula igual que B', () => {
    expect(unica('reversion', [partida()], noviembre)).toMatchObject({
      realizadoCentavos: 0,
      noRealizadoCentavos: -5000,
    });
  });

  it('con un pago parcial el realizado se mide contra el valor original', () => {
    const linea = unica('reversion', [deDiciembre()], diciembre);

    expect(linea.baseEnQuetzalesCentavos).toBe(770000);
    expect(linea.realizadoCentavos).toBe(308000 - 312000);
    expect(linea.noRealizadoCentavos).toBe(462000 - 466800);
  });

  it('el pago que salda la partida libera todo el valor original que quedaba', () => {
    const linea = unica('reversion', [deEnero()], enero);

    expect(linea).toMatchObject({ baseEnQuetzalesCentavos: 462000, realizadoCentavos: 3000, noRealizadoCentavos: 0 });
  });
});

describe('retención, notas, apertura y conversiones', () => {
  it('una partida cuyo valor original ya descuenta la retención usa solo lo que se paga', () => {
    const sinRetencion = partida({
      valorOriginalEnQuetzalesCentavos: 693000,
      montoOriginalCentavos: 90000,
      saldoAlFinalCentavos: 90000,
    });

    const linea = unica('acumulativo', [sinRetencion], noviembre);

    expect(linea.noRealizadoCentavos).toBe(693000 - 697500);
  });

  it('un saldo a favor (activo) gana cuando sube el tipo y su aplicación se mide contra lo que va en libros', () => {
    const nota = partida({
      naturaleza: 'saldo_a_favor',
      sentido: 'activo',
      valorOriginalEnQuetzalesCentavos: 77000,
      montoOriginalCentavos: 10000,
      saldoAlFinalCentavos: 10000,
    });
    const aplicada = { ...nota, saldoAlInicioCentavos: 10000, saldoAlFinalCentavos: 0 };
    const aplicacion = {
      fecha: '2026-12-10',
      montoCentavos: 10000,
      enQuetzalesCentavos: 77800,
      clase: 'nota',
    } as const;

    const alNacer = unica('acumulativo', [nota], noviembre);
    const alAplicar = unica('acumulativo', [{ ...aplicada, liquidaciones: [aplicacion] }], diciembre);

    expect(alNacer.noRealizadoCentavos).toBe(500);
    expect(alAplicar).toMatchObject({ realizadoCentavos: 300, noRealizadoCentavos: 0 });
  });

  it('la apertura de un saldo inicial extranjero liquidada al tipo del documento no genera diferencial', () => {
    const conApertura = partida({
      saldoAlInicioCentavos: 100000,
      saldoAlFinalCentavos: 0,
      liquidaciones: [{ fecha: '2026-12-01', montoCentavos: 100000, enQuetzalesCentavos: 775000, clase: 'apertura' }],
    });

    expect(unica('acumulativo', [conApertura], diciembre)).toMatchObject({
      realizadoCentavos: 0,
      noRealizadoCentavos: 0,
    });
  });

  it('una conversión entre cuentas trae su realizado puntual y no necesita tipos', () => {
    const conversion = partida({
      forma: 'realizado',
      naturaleza: 'conversion',
      sentido: 'activo',
      diferencialCentavos: -1250,
    });

    for (const metodo of ['acumulativo', 'reversion'] as const) {
      const [linea] = calcularDiferencial({ metodo, partidas: [conversion], tipos: new Map(), desde: '2026-12-01' });
      expect(linea).toMatchObject({ realizadoCentavos: -1250, noRealizadoCentavos: 0, tipoDeCierre: null });
    }
  });

  it('una partida sin saldo ni actividad no sale en el reporte', () => {
    const saldada = partida({ saldoAlInicioCentavos: 0, saldoAlFinalCentavos: 0, fechaDeOrigen: '2026-10-01' });

    expect(calcularDiferencial(entrada('acumulativo', [saldada], diciembre))).toEqual([]);
  });
});

describe('cuenta bancaria en dólares (fondo)', () => {
  const cuenta = (cambios = {}) =>
    partida({
      naturaleza: 'cuenta_bancaria',
      sentido: 'activo',
      forma: 'fondo',
      fechaDeOrigen: '2026-11-02',
      ...cambios,
    });
  const alCerrarNoviembre = cuenta({
    valorOriginalEnQuetzalesCentavos: 385000,
    montoOriginalCentavos: 50000,
    saldoAlFinalCentavos: 50000,
    movimientosEnQuetzalesCentavos: 385000,
  });
  const alCerrarDiciembre = cuenta({
    valorOriginalEnQuetzalesCentavos: 307000,
    saldoAlInicioCentavos: 50000,
    saldoAlFinalCentavos: 40000,
    movimientosEnQuetzalesCentavos: -78000,
  });
  const dic = { desde: '2026-12-01', inicio: '7.75', cierre: '7.70' };

  it('el primer mes gana lo que subió el tipo sobre lo depositado', () => {
    for (const metodo of ['acumulativo', 'reversion'] as const) {
      expect(unica(metodo, [alCerrarNoviembre], noviembre).noRealizadoCentavos).toBe(2500);
    }
  });

  it('B parte del cierre anterior y C del valor original acumulado', () => {
    expect(unica('acumulativo', [alCerrarDiciembre], dic)).toMatchObject({
      baseEnQuetzalesCentavos: 387500,
      noRealizadoCentavos: 308000 - (387500 - 78000),
      realizadoCentavos: 0,
    });
    expect(unica('reversion', [alCerrarDiciembre], dic).noRealizadoCentavos).toBe(308000 - 307000);
  });

  it('una cuenta que pierde valor da pérdida (negativa)', () => {
    const baja = alCerrarNoviembre;

    expect(
      unica('acumulativo', [baja], { desde: '2026-11-01', inicio: null, cierre: '7.60' }).noRealizadoCentavos,
    ).toBe(-5000);
  });
});

describe('documento anulado con saldo pendiente (U-3)', () => {
  const anulacion = {
    fecha: '2026-12-10',
    montoCentavos: 100000,
    enQuetzalesCentavos: 770000,
    clase: 'anulacion',
  } as const;
  const anulada = () => partida({ saldoAlInicioCentavos: 100000, saldoAlFinalCentavos: 0, liquidaciones: [anulacion] });

  it('con el método acumulativo deshace el diferencial acumulado en una línea de reversión por anulación', () => {
    const lineas = calcularDiferencial(entrada('acumulativo', [anulada()], diciembre));

    expect(lineas.map(({ naturaleza }) => naturaleza)).toEqual(['cuenta_por_pagar', 'reversion_por_anulacion']);
    expect(lineas[0]).toMatchObject({ realizadoCentavos: 0, noRealizadoCentavos: 0, saldoAlFinalCentavos: 0 });
    expect(lineas[1]).toMatchObject({ realizadoCentavos: 5000, resultadoCentavos: 5000 });
  });

  it('con el método de reversión el valor original ya liquida sin diferencia y el cierre anterior se reversa', () => {
    const [linea, ...otras] = calcularDiferencial(entrada('reversion', [anulada()], diciembre));

    expect(otras).toEqual([]);
    expect(linea).toMatchObject({ realizadoCentavos: 0, noRealizadoCentavos: 0, resultadoCentavos: 5000 });
  });

  it('la reversión por anulación no lleva sugerencia fiscal', () => {
    const regimen = { regimenIva: 'general', regimenIsr: 'utilidades' };

    const sugerencia = sugerirTratoFiscal({
      naturaleza: 'reversion_por_anulacion',
      realizado: true,
      montoCentavos: 5000,
      regimen,
    });

    expect(sugerencia).toBeNull();
  });
});
