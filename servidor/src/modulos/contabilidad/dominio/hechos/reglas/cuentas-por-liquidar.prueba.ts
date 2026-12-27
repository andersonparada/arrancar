import { describe, expect, it } from 'vitest';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { ReglaDeAnticipoAnulado, ReglaDeAnticipoEntregado } from './cuentas-por-liquidar-anticipos.js';
import { ReglaDeGastoAsignado, ReglaDeGastoQuitado } from './cuentas-por-liquidar-gastos.js';
import { ReglaDeAnticipoLiquidado, ReglaDeAnticipoReabierto } from './cuentas-por-liquidar-liquidacion.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

describe('entregar y anular un anticipo', () => {
  const entrega = {
    empresaId: 'e',
    anticipoId: 'ant-1',
    numero: 4,
    fecha: '2026-05-10',
    montoCentavos: 250_000,
    cuentaBancariaId: 'banco-1',
    beneficiario: 'María López',
  };

  it('entregar saca el dinero del banco y lo deja por liquidar', () => {
    const plan = new ReglaDeAnticipoEntregado().planear(evento('cuentas-por-liquidar.anticipo_entregado', entrega));

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'anticipos_por_liquidar', debe: 250_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', cuentaBancariaId: 'banco-1', haber: 250_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it.each([
    ['sin_inverso', { forma: 'cancelar', sinVeto: false }],
    ['con_inverso', { forma: 'reversar' }],
  ])('anular (%s) deshace la entrega', (anulacionEnBancos, forma) => {
    const plan = new ReglaDeAnticipoAnulado().planear(
      evento('cuentas-por-liquidar.anticipo_anulado', { ...entrega, anulacionEnBancos }),
    );

    expect(plan).toMatchObject({
      cancelacion: { origen: { modulo: 'cuentas-por-liquidar.anticipos', documentoId: 'ant-1' }, cancelacion: forma },
    });
  });
});

const gasto = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  gastoId: 'gasto-1',
  anticipoId: 'ant-1',
  clase: 'documento',
  documentoDeCompraId: 'doc-1',
  fecha: '2026-05-12',
  montoCentavos: 56_000,
  montoRetenidoCentavos: 0,
  resta: false,
  conActivoFijo: false,
  conceptoDeGastoId: null,
  tratamientoSinDocumento: null,
  ...cambios,
});

describe('los gastos (V-2: se reconocen al asignar)', () => {
  const asignar = (cambios?: Record<string, unknown>) =>
    new ReglaDeGastoAsignado().planear(evento('cuentas-por-liquidar.gasto_asignado', gasto(cambios)));

  it('un documento baja «documentos por asignar» contra el anticipo; una nota de crédito, al revés', () => {
    expect(lineasDe(asignar())).toMatchObject([
      { rol: 'documentos_por_asignar', debe: 56_000 },
      { rol: 'anticipos_por_liquidar', haber: 56_000 },
    ]);
    expect(lineasDe(asignar({ resta: true }))).toMatchObject([
      { rol: 'anticipos_por_liquidar', debe: 56_000 },
      { rol: 'documentos_por_asignar', haber: 56_000 },
    ]);
  });

  it('un gasto sin documento va a su concepto, y sin concepto a las pérdidas no deducibles', () => {
    const base = { clase: 'sin_documento', documentoDeCompraId: null, tratamientoSinDocumento: 'no_deducible' };

    expect(lineasDe(asignar({ ...base, conceptoDeGastoId: 'c-1' }))[0]).toMatchObject({
      rol: 'gasto_por_concepto',
      llave: 'c-1',
    });
    expect(lineasDe(asignar(base))[0]).toMatchObject({ rol: 'perdidas_no_deducibles' });
    expect(() => asignar({ ...base, tratamientoSinDocumento: 'renta_del_trabajo' })).toThrow(HechoIncompleto);
  });

  it('quitar un gasto cancela su asignación sin vetar', () => {
    const plan = new ReglaDeGastoQuitado().planear(
      evento('cuentas-por-liquidar.gasto_quitado', { ...gasto(), volvioALaBandeja: true }),
    );

    expect(plan).toMatchObject({
      cancelacion: {
        origen: { modulo: 'cuentas-por-liquidar.gastos', documentoId: 'gasto-1' },
        cancelacion: { forma: 'cancelar', sinVeto: true },
      },
    });
  });
});

const liquidacion = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  anticipoId: 'ant-1',
  numero: 4,
  fecha: '2026-05-30',
  beneficiarioId: 'b-1',
  esEmpleado: true,
  montoCentavos: 250_000,
  gastadoCentavos: 250_000,
  devueltoCentavos: 0,
  movimientoDeDevolucionId: null,
  cuentaBancariaDeDevolucionId: null,
  reembolsadoCentavos: 0,
  movimientoDeReembolsoId: null,
  cuentaBancariaDeReembolsoId: null,
  noLiquidadoCentavos: 0,
  destinoDeNoLiquidado: null,
  cuotas: null,
  ...cambios,
});

describe('liquidar un anticipo', () => {
  const liquidar = (cambios?: Record<string, unknown>) =>
    new ReglaDeAnticipoLiquidado().planear(evento('cuentas-por-liquidar.anticipo_liquidado', liquidacion(cambios)));

  it('si todo se gastó no hay partida', () => {
    expect(liquidar()).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-05-30' });
  });

  it('lo devuelto entra al banco de la devolución y baja el anticipo', () => {
    const plan = liquidar({
      gastadoCentavos: 200_000,
      devueltoCentavos: 50_000,
      cuentaBancariaDeDevolucionId: 'banco-2',
    });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-2', debe: 50_000 },
      { rol: 'anticipos_por_liquidar', haber: 50_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it.each([
    ['cobrar', 'cuentas_por_cobrar_a_empleados'],
    ['perdida', 'perdidas_no_deducibles'],
  ])('lo no liquidado con destino %s va a %s', (destinoDeNoLiquidado, rol) => {
    const plan = liquidar({ noLiquidadoCentavos: 30_000, destinoDeNoLiquidado });

    expect(lineasDe(plan)).toMatchObject([
      { rol, debe: 30_000 },
      { rol: 'anticipos_por_liquidar', haber: 30_000 },
    ]);
  });

  it('lo gastado de más se reembolsa desde el banco del reembolso y cierra lo que debía el anticipo', () => {
    const plan = liquidar({
      gastadoCentavos: 270_000,
      reembolsadoCentavos: 20_000,
      cuentaBancariaDeReembolsoId: 'banco-3',
    });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'anticipos_por_liquidar', debe: 20_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-3', haber: 20_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('la renta del trabajo no tiene regla todavía; una devolución sin cuenta bancaria o un destino faltante son incompletos', () => {
    expect(liquidar({ noLiquidadoCentavos: 1, destinoDeNoLiquidado: 'renta_del_trabajo' })).toMatchObject({
      tipo: 'sin_regla',
      codigo: 'destino_de_lo_no_liquidado_sin_regla',
    });
    expect(() => liquidar({ devueltoCentavos: 1 })).toThrow(HechoIncompleto);
    expect(() => liquidar({ noLiquidadoCentavos: 1 })).toThrow(HechoIncompleto);
    expect(() => liquidar({ reembolsadoCentavos: 1 })).toThrow(HechoIncompleto);
  });

  it.each([
    ['con_inverso', { forma: 'reversar' }],
    ['sin_inverso', { forma: 'cancelar', sinVeto: false }],
    [null, { forma: 'cancelar', sinVeto: false }],
  ])('reabrir (%s) deshace la liquidación de su origen', (anulacionEnBancos, forma) => {
    const plan = new ReglaDeAnticipoReabierto().planear(
      evento('cuentas-por-liquidar.anticipo_reabierto', { ...liquidacion(), anulacionEnBancos }),
    );

    expect(plan).toMatchObject({
      cancelacion: {
        origen: { modulo: 'cuentas-por-liquidar.liquidaciones', documentoId: 'ant-1' },
        cancelacion: forma,
      },
    });
  });
});
