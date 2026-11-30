import { describe, expect, it } from 'vitest';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { calcularDiferencial } from './calcular-diferencial.js';
import { MesInvalido, PartidaIncoherente, PartidaNoMonetaria, TipoDeCierreFaltante } from './errores.js';
import { rangoDelMes } from './mes.js';
import { diaAnterior } from './metodos/hechos-de-partida.js';
import { revisarOperacion } from './operacion-por-revisar.js';
import { entrada, partida, tiposDe } from './partidas-de-prueba.soporte.js';
import { proporcional } from './proporcion.js';
import { sugerirTratoFiscal, type RegimenDeLaEmpresa } from './sugerencia-fiscal.js';
import { totalizar, totalizarPorNaturaleza } from './totales-del-diferencial.js';

const diciembre = { desde: '2026-12-01', inicio: '7.75', cierre: '7.78' };

describe('lo que rechaza el cálculo', () => {
  it('una partida no monetaria (anticipo, inventario, activo fijo) no se revalúa', () => {
    const anticipo = { ...partida(), monetaria: false } as unknown as ReturnType<typeof partida>;

    expect(() => calcularDiferencial(entrada('acumulativo', [anticipo], diciembre))).toThrow(PartidaNoMonetaria);
  });

  it('un saldo final que no cuadra con lo liquidado', () => {
    const rota = partida({ saldoAlInicioCentavos: 100000, saldoAlFinalCentavos: 90000 });

    for (const metodo of ['acumulativo', 'reversion'] as const) {
      expect(() => calcularDiferencial(entrada(metodo, [rota], diciembre))).toThrow(PartidaIncoherente);
    }
  });

  it('una partida nacida en el mes con saldo al inicio', () => {
    const rota = partida({ saldoAlInicioCentavos: 5 });

    expect(() => calcularDiferencial(entrada('acumulativo', [rota], { ...diciembre, desde: '2026-11-01' }))).toThrow(
      PartidaIncoherente,
    );
  });

  it('liquidar una partida sin saldo', () => {
    const rota = partida({
      saldoAlInicioCentavos: 0,
      saldoAlFinalCentavos: 0,
      fechaDeOrigen: '2026-10-01',
      liquidaciones: [{ fecha: '2026-12-02', montoCentavos: 10, enQuetzalesCentavos: 80, clase: 'pago' }],
    });

    expect(() => calcularDiferencial(entrada('acumulativo', [rota], diciembre))).toThrow(PartidaIncoherente);
  });

  it('un pago anulado sobre una partida saldada la reabre sin cortar el reporte, con B y con C', () => {
    const reabierta = partida({
      saldoAlInicioCentavos: 0,
      saldoAlFinalCentavos: 10000,
      montoOriginalCentavos: 10000,
      valorOriginalEnQuetzalesCentavos: 77000,
      fechaDeOrigen: '2026-10-05',
      liquidaciones: [{ fecha: '2026-12-02', montoCentavos: -10000, enQuetzalesCentavos: -78000, clase: 'pago' }],
    });

    const b = calcularDiferencial(entrada('acumulativo', [reabierta], diciembre));
    const c = calcularDiferencial(entrada('reversion', [reabierta], diciembre));

    expect(b).toHaveLength(1);
    expect(c).toHaveLength(1);
    expect(b[0]?.saldoAlFinalCentavos).toBe(10000);
    expect(b[0]?.baseEnQuetzalesCentavos).toBe(0);
    expect(b[0]?.realizadoCentavos).toBe(500);
    expect(c[0]?.realizadoCentavos).toBe(1000);
  });

  it('el método C no admite un monto original en cero', () => {
    const rota = partida({ montoOriginalCentavos: 0, saldoAlInicioCentavos: 5, saldoAlFinalCentavos: 5 });

    expect(() => calcularDiferencial(entrada('reversion', [rota], diciembre))).toThrow(PartidaIncoherente);
  });

  it('falta el tipo de inicio si la partida ya existía, o el de la moneda', () => {
    const existente = partida({ saldoAlInicioCentavos: 100000 });
    const sinInicio = entrada('acumulativo', [existente], { ...diciembre, inicio: null });
    const sinMoneda = { ...entrada('acumulativo', [existente], diciembre), tipos: new Map() };

    expect(() => calcularDiferencial(sinInicio)).toThrow(TipoDeCierreFaltante);
    expect(() => calcularDiferencial(sinMoneda)).toThrow(TipoDeCierreFaltante);
    expect(tiposDe(null, '7.5').inicio).toBeNull();
  });

  it('cruce de año: el cierre anterior de enero es el 31 de diciembre y febrero bisiesto tiene 29 días', () => {
    expect(diaAnterior('2027-01-01')).toBe('2026-12-31');
    expect(diaAnterior('2028-03-01')).toBe('2028-02-29');
    expect(rangoDelMes('2028-02')).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' });
    expect(() => rangoDelMes('2026-13')).toThrow(MesInvalido);
  });

  it('una partida de diciembre nacida el 15 es existente en enero', () => {
    const existente = partida({ fechaDeOrigen: '2026-12-15', saldoAlInicioCentavos: 100000 });

    const [linea] = calcularDiferencial(
      entrada('acumulativo', [existente], { desde: '2027-01-01', inicio: '7.7', cierre: '7.8' }),
    );

    expect(linea).toMatchObject({ baseEnQuetzalesCentavos: 770000, noRealizadoCentavos: -10000 });
  });
});

describe('proporcional', () => {
  it('reparte redondeando desde la mitad y sin pasar por decimales', () => {
    expect(proporcional(1000, 1, 3)).toBe(333);
    expect(proporcional(1000, 2, 3)).toBe(667);
    expect(proporcional(5, 1, 2)).toBe(3);
    expect(proporcional(-5, 1, 2)).toBe(-3);
    expect(proporcional(99_999_999_999_999, 33_333, 100_000)).toBe(33_333_000_000_000);
  });

  it('la parte igual al total devuelve el valor completo', () => {
    expect(proporcional(777, 40, 40)).toBe(777);
  });
});

describe('totales', () => {
  const lineas = calcularDiferencial(
    entrada(
      'acumulativo',
      [
        partida(),
        partida({
          registroId: 'doc-2',
          naturaleza: 'cuenta_bancaria',
          sentido: 'activo',
          forma: 'fondo',
          saldoAlFinalCentavos: 10000,
          valorOriginalEnQuetzalesCentavos: 77000,
          movimientosEnQuetzalesCentavos: 77000,
        }),
      ],
      { desde: '2026-11-01', inicio: null, cierre: '7.75' },
    ),
  );

  it('separan ganancias y pérdidas y suman realizado y no realizado', () => {
    expect(totalizar(lineas)).toEqual({
      realizadoCentavos: 0,
      noRealizadoCentavos: -5000 + 500,
      reversionCentavos: 0,
      gananciasCentavos: 500,
      perdidasCentavos: -5000,
      resultadoCentavos: -4500,
    });
  });

  it('agrupan por naturaleza', () => {
    expect(totalizarPorNaturaleza(lineas).map((t) => [t.naturaleza, t.resultadoCentavos])).toEqual([
      ['cuenta_por_pagar', -5000],
      ['cuenta_bancaria', 500],
    ]);
  });
});

describe('sugerencia fiscal por régimen (dictamen §5)', () => {
  const utilidades = { regimenIva: 'general', regimenIsr: 'utilidades' };
  const simplificado = { regimenIva: 'general', regimenIsr: 'opcional_simplificado' };
  const trato = (
    regimen: RegimenDeLaEmpresa | null,
    hecho: {
      naturaleza: 'cuenta_bancaria' | 'cuenta_por_pagar' | 'conversion';
      realizado: boolean;
      montoCentavos: number;
    },
  ) => sugerirTratoFiscal({ ...hecho, regimen })?.trato;

  it('la ganancia, realizada o no, es renta bruta en utilidades y en el opcional simplificado', () => {
    expect(trato(utilidades, { naturaleza: 'cuenta_bancaria', realizado: false, montoCentavos: 100 })).toBe(
      'renta_bruta',
    );
    expect(trato(simplificado, { naturaleza: 'cuenta_por_pagar', realizado: true, montoCentavos: 100 })).toBe(
      'renta_bruta',
    );
  });

  it('la pérdida no realizada solo se deduce en cuentas por pagar', () => {
    expect(trato(utilidades, { naturaleza: 'cuenta_por_pagar', realizado: false, montoCentavos: -100 })).toBe(
      'deducible',
    );
    expect(trato(utilidades, { naturaleza: 'cuenta_bancaria', realizado: false, montoCentavos: -100 })).toBe(
      'no_deducible',
    );
  });

  it('la pérdida realizada de una conversión entre cuentas se deja a revisar (compraventa con banco SIB)', () => {
    expect(trato(utilidades, { naturaleza: 'conversion', realizado: true, montoCentavos: -500 })).toBe('a_revisar');
  });

  it('la pérdida realizada de una cuenta bancaria se deja a revisar y la de una deuda se deduce', () => {
    expect(trato(utilidades, { naturaleza: 'cuenta_bancaria', realizado: true, montoCentavos: -100 })).toBe(
      'a_revisar',
    );
    expect(trato(utilidades, { naturaleza: 'cuenta_por_pagar', realizado: true, montoCentavos: -100 })).toBe(
      'deducible',
    );
  });

  it('en el opcional simplificado ninguna pérdida se deduce', () => {
    expect(trato(simplificado, { naturaleza: 'cuenta_por_pagar', realizado: true, montoCentavos: -100 })).toBe(
      'no_deducible',
    );
  });

  it('el pequeño contribuyente y el exento no tienen efecto; sin régimen no se sugiere; en cero no hay nada', () => {
    expect(
      sugerirTratoFiscal({
        naturaleza: 'cuenta_bancaria',
        realizado: true,
        montoCentavos: 5,
        regimen: { regimenIva: 'pequeno_contribuyente', regimenIsr: null },
      })?.trato,
    ).toBe('sin_efecto');
    expect(
      trato(
        { regimenIva: 'general', regimenIsr: 'exento' },
        { naturaleza: 'cuenta_bancaria', realizado: true, montoCentavos: 5 },
      ),
    ).toBe('sin_efecto');
    expect(trato(null, { naturaleza: 'cuenta_bancaria', realizado: true, montoCentavos: 5 })).toBe('sin_regimen');
    expect(
      trato(
        { regimenIva: 'general', regimenIsr: null },
        { naturaleza: 'cuenta_bancaria', realizado: true, montoCentavos: 5 },
      ),
    ).toBe('sin_regimen');
    expect(trato(utilidades, { naturaleza: 'cuenta_bancaria', realizado: true, montoCentavos: 0 })).toBeUndefined();
  });
});

describe('operaciones con tipo por revisar', () => {
  const operacion = {
    modulo: 'cuentas-por-pagar',
    recurso: 'cuentas-por-pagar.pagos',
    registroId: 'pago-1',
    descripcion: 'Pago 1',
    ruta: null,
    moneda: 'USD',
    fecha: '2026-11-16',
    fechaDelTipoDeCambio: '2026-11-16',
    tipoDeCambio: '7.7',
    montoEnMonedaCentavos: 10000,
    montoEnQuetzalesCentavos: 77000,
  };

  it('con el tipo vigente igual y de su fecha no hay nada que revisar', () => {
    expect(revisarOperacion(operacion, { tipo: TipoDeCambio.crear('7.7'), fechaDelTipo: '2026-11-16' })).toBeNull();
  });

  it('un tipo anterior se marca si el vigente hoy es de una fecha posterior', () => {
    const marcada = revisarOperacion(
      { ...operacion, fechaDelTipoDeCambio: '2026-11-13' },
      { tipo: TipoDeCambio.crear('7.7'), fechaDelTipo: '2026-11-16' },
    );

    expect(marcada).toMatchObject({ motivos: ['tipo_anterior'], tipoVigente: '7.7' });
  });

  it('un pago de fin de semana con el tipo del viernes, que es el vigente, no se marca', () => {
    const delSabado = { ...operacion, moneda: 'EUR', fecha: '2026-11-28', fechaDelTipoDeCambio: '2026-11-27' };

    expect(revisarOperacion(delSabado, { tipo: TipoDeCambio.crear('7.7'), fechaDelTipo: '2026-11-27' })).toBeNull();
  });

  it('sin tipo vigente no hay nada con qué comparar', () => {
    expect(revisarOperacion({ ...operacion, fechaDelTipoDeCambio: '2026-11-13' }, null)).toBeNull();
  });

  it('un tipo distinto del vigente hoy muestra cuánto cambiaría en quetzales', () => {
    const marcada = revisarOperacion(operacion, { tipo: TipoDeCambio.crear('7.75'), fechaDelTipo: '2026-11-16' });

    expect(marcada).toMatchObject({
      motivos: ['tipo_distinto_del_vigente'],
      tipoVigente: '7.75',
      diferenciaEnQuetzalesCentavos: 500,
    });
  });
});
