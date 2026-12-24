import { describe, expect, it } from 'vitest';
import { exigirSoloSaldosIniciales, fechaDeLaApertura } from '../cobros/apertura.js';
import type { DocumentoPorCobrar } from '../documento-por-cobrar.js';
import { revisionDeCierreDeVentasYCobros } from './revision-de-cierre.js';
import { prepararSaldoInicial, type SolicitudDeSaldoInicial } from './saldo-inicial.js';

const INICIO = '2026-01-01';
const solicitud = (cambios: Partial<SolicitudDeSaldoInicial> = {}): SolicitudDeSaldoInicial => ({
  clienteId: 'cliente',
  tipo: 'factura',
  numero: ' 15 ',
  serie: 'A',
  fechaEmision: '2025-12-01',
  total: '100.00',
  saldoPendiente: '60.00',
  ...cambios,
});
const preparar = (cambios: Partial<SolicitudDeSaldoInicial> = {}) => prepararSaldoInicial(solicitud(cambios), INICIO);

describe('saldo inicial de clientes', () => {
  it('prepara un cargo sin vencimiento y una nota como abono', () => {
    expect(preparar()).toMatchObject({ clase: 'cargo', numero: '15', saldoAlInicioCentavos: 6000, vencimiento: null });
    expect(preparar({ tipo: 'nota_de_credito' })).toMatchObject({ clase: 'abono' });
  });

  it.each([
    [{ fechaEmision: INICIO }, 'emision_no_anterior_al_inicio'],
    [{ saldoPendiente: '100.01' }, 'dato_de_saldo_inicial_invalido'],
    [{ saldoPendiente: '0' }, 'dato_de_saldo_inicial_invalido'],
    [{ numero: ' ' }, 'dato_de_saldo_inicial_invalido'],
    [{ total: null }, 'dato_de_saldo_inicial_invalido'],
    [{ tipo: 'nota_de_abono', vencimiento: '2025-12-30' }, 'dato_de_saldo_inicial_invalido'],
    [{ contrasenaDelCliente: 'C-1' }, 'dato_de_saldo_inicial_invalido'],
    [{ tipo: 'saldo_a_favor' }, 'dato_de_saldo_inicial_invalido'],
    [{ vencimiento: '2025-11-30' }, 'vencimiento_invalido'],
  ] as const)('rechaza %j', (cambios, codigo) => {
    expect(() => preparar(cambios)).toThrow(expect.objectContaining({ codigo }));
  });

  const favor = { tipo: 'saldo_a_favor', serie: null, numero: null, total: null } as const;

  it('un saldo a favor es solo el dinero, con la clase de recibo que se elija: nunca se supone', () => {
    expect(preparar({ ...favor, claseDelSaldoAFavor: 'pago_de_control' })).toMatchObject({
      montoCentavos: 6000,
      claseDeRecibo: 'pago_de_control',
    });
    expect(() => preparar(favor)).toThrow(expect.objectContaining({ codigo: 'clase_del_saldo_obligatoria' }));
    expect(() => preparar({ claseDelSaldoAFavor: 'cobro' })).toThrow(
      expect.objectContaining({ codigo: 'dato_de_saldo_inicial_invalido' }),
    );
  });

  it.each(['fechaDeContrasena', 'fechaProbableDePago', 'vencimiento'] as const)(
    'un saldo a favor con %s se rechaza en ese campo en vez de ignorarlo',
    (campo) => {
      expect(() => preparar({ ...favor, claseDelSaldoAFavor: 'cobro', [campo]: '2025-12-20' })).toThrow(
        expect.objectContaining({ codigo: 'dato_de_saldo_inicial_invalido', detalles: { campo } }),
      );
    },
  );
});

describe('cuenta de apertura', () => {
  const base = { fechaDeInicio: INICIO, hoy: '2026-03-01', fecha: undefined };

  it('usa la fecha de inicio con la carga abierta y la elegida, desde el inicio, ya cerrada', () => {
    expect(fechaDeLaApertura({ ...base, cargaCerrada: false, fecha: '2026-02-01' })).toBe(INICIO);
    expect(fechaDeLaApertura({ ...base, cargaCerrada: true })).toBe('2026-03-01');
    expect(() => fechaDeLaApertura({ ...base, cargaCerrada: true, fecha: '2025-12-31' })).toThrow();
  });

  it('solo cobra saldos iniciales', () => {
    const documento = { origen: 'libro_de_ventas', serie: null, numero: '1' } as DocumentoPorCobrar;
    expect(() => exigirSoloSaldosIniciales([documento])).toThrow(
      expect.objectContaining({ codigo: 'solo_saldos_iniciales' }),
    );
  });
});

describe('revisión del cierre de la carga', () => {
  const vencidos = { cantidad: 0, montoCentavos: 0 };

  it.each([
    { cantidad: 1, mensaje: 'Hay 1 venta fiada ya pagada antes de la fecha de inicio. No la cargue también' },
    { cantidad: 3, mensaje: 'Hay 3 ventas fiadas ya pagadas antes de la fecha de inicio. No las cargue también' },
  ])('avisa las ventas fiadas ya pagadas ($cantidad), que no deben cargarse otra vez', ({ cantidad, mensaje }) => {
    const revision = revisionDeCierreDeVentasYCobros({
      fechaDeInicio: INICIO,
      saldos: { clientes: [], vencidos, ventasPagadas: cantidad },
      turnosAbiertos: null,
    });
    expect(revision.hallazgos[0]).toMatchObject({
      codigo: 'ventas_fiadas_ya_pagadas',
      nivel: 'aviso',
      mensaje: `${mensaje} en los saldos iniciales; lo cobrado ya debe estar en los saldos de caja y bancos.`,
    });
  });

  it('avisa los turnos abiertos y que no hay saldos, sin cifras de cartera apagada', () => {
    const conCartera = revisionDeCierreDeVentasYCobros({
      fechaDeInicio: INICIO,
      saldos: { clientes: [], vencidos, ventasPagadas: 0 },
      turnosAbiertos: { total: 2, sinAsignar: 1 },
    });
    expect(conCartera.hallazgos[0]!.mensaje).toBe(
      '2 turnos de caja anteriores al 01/01/2026 siguen abiertos (1 en una caja que usted no tiene asignada). Ciérrelos antes de cerrar la carga.',
    );
    expect(conCartera.hallazgos.map(({ codigo }) => codigo)).toEqual(['turnos_abiertos', 'sin_saldos_iniciales']);
    const sinCartera = revisionDeCierreDeVentasYCobros({
      fechaDeInicio: INICIO,
      saldos: null,
      turnosAbiertos: { total: 0, sinAsignar: 0 },
    });
    expect(sinCartera).toMatchObject({ ruta: null, hallazgos: [], cifras: [] });
  });

  it('separa el saldo de clientes de su saldo a favor', () => {
    const clientes = [
      { documentos: 1, cargosCentavos: 500, aFavorCentavos: 0 },
      { documentos: 0, cargosCentavos: 0, aFavorCentavos: 200 },
    ];
    const revision = revisionDeCierreDeVentasYCobros({
      fechaDeInicio: INICIO,
      saldos: { clientes, vencidos, ventasPagadas: 0 },
      turnosAbiertos: null,
    });
    const valores = Object.fromEntries(revision.cifras.map(({ clave, valor }) => [clave, valor]));
    expect(valores).toMatchObject({ saldo_de_clientes: '5.00', saldo_a_favor_de_clientes: '2.00' });
  });
});
