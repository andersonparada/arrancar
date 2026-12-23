/**
 * Prueba de integración contra PostgreSQL: desde cuándo algo mueve un saldo inicial, por cada clase de movimiento, con
 * una fecha de inicio nueva del 01/01/2026 (corte: 31/12/2025).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import {
  borrarMovimientos,
  cargarDatos,
  primerMovimiento,
  type DatosDeLaPrueba,
} from './movimientos-antes-del-inicio.soporte.js';
import { conciliar } from './movimientos-de-bancos.soporte.js';

const DIA_NUEVO = '2026-01-01';
const DIA_ANTERIOR = '2025-12-31';
const ANTES = '2025-12-20';
let d: DatosDeLaPrueba;

beforeAll(async () => {
  d = await cargarDatos('cuentasporpagarfechainicio');
});

afterEach(async () => {
  await borrarMovimientos(d);
});

afterAll(async () => {
  await grupoConexiones.end();
});

const FORMAS = [
  'cheque',
  'nota_de_debito',
  'nota_ligada',
  'cuenta_de_apertura',
  'efectivo',
  'cheque_de_apertura',
  'tarjeta',
] as const;

describe('pagos de un saldo inicial', () => {
  it.each(FORMAS)('%s: cuenta el del día anterior y no el del mismo día', async (forma) => {
    await d.pagar({ forma, fecha: DIA_NUEVO });
    expect(await primerMovimiento(d, DIA_NUEVO)).toBeNull();

    await d.pagar({ forma, fecha: DIA_ANTERIOR });
    expect(await primerMovimiento(d, DIA_NUEVO)).toBe(DIA_ANTERIOR);
  });

  it('lo anulado después del corte cuenta y lo anulado en o antes no', async () => {
    await d.pagar({ forma: 'cheque', fecha: ANTES, anulado: DIA_ANTERIOR });
    expect(await primerMovimiento(d, DIA_NUEVO)).toBeNull();

    await d.pagar({ forma: 'cuenta_de_apertura', fecha: DIA_ANTERIOR, anulado: DIA_NUEVO });
    // La fecha que se ofrece es la del primero que rigió algún día: con ella o una anterior siempre se puede.
    expect(await primerMovimiento(d, DIA_NUEVO)).toBe(ANTES);
    expect(await primerMovimiento(d, ANTES)).toBeNull();
  });

  it('el de un documento que no es saldo inicial no cuenta', async () => {
    await d.pagar({ forma: 'cheque', fecha: ANTES, inicial: false });

    expect(await primerMovimiento(d, DIA_NUEVO)).toBeNull();
  });
});

describe('un cheque posfechado entregado antes del nuevo inicio, con fecha posterior', () => {
  const NUEVO = '2026-02-01';
  const posfechado = () => d.pagar({ forma: 'cheque', fecha: '2026-02-15', entregado: '2026-01-10' });
  const enero = { anio: 2026, mes: 1 };

  it('cobrado en una conciliación autorizada de un mes anterior impide el cambio y da el fin de ese mes', async () => {
    await conciliar(d.contexto, { movimientoId: await posfechado(), estado: 'autorizada', ...enero });

    expect(await primerMovimiento(d, NUEVO)).toBe('2026-01-31');
  });

  it('sin conciliar lo deja pasar', async () => {
    await posfechado();

    expect(await primerMovimiento(d, NUEVO)).toBeNull();
  });

  it('con la conciliación sin autorizar lo deja pasar', async () => {
    await conciliar(d.contexto, { movimientoId: await posfechado(), estado: 'elaborada', ...enero });

    expect(await primerMovimiento(d, NUEVO)).toBeNull();
  });
});

describe('notas aplicadas', () => {
  it.each(['cargo', 'nota'] as const)(
    'con %s inicial: cuenta la del día anterior y no la del mismo día',
    async (lado) => {
      await d.aplicarNota(lado, DIA_NUEVO);
      expect(await primerMovimiento(d, DIA_NUEVO)).toBeNull();

      await d.aplicarNota(lado, DIA_ANTERIOR);
      expect(await primerMovimiento(d, DIA_NUEVO)).toBe(DIA_ANTERIOR);
    },
  );
});

describe.each([
  { clase: 'ajuste del saldo libre de una nota', registrar: 'ajustarNota' },
  { clase: 'diferencia saldada de un cargo', registrar: 'saldarDiferencia' },
  { clase: 'reintegro contra una nota', registrar: 'reintegrar' },
] as const)('$clase', ({ registrar }) => {
  it('cuenta el del día anterior y no el del mismo día', async () => {
    await d[registrar](DIA_NUEVO);
    expect(await primerMovimiento(d, DIA_NUEVO)).toBeNull();

    await d[registrar](DIA_ANTERIOR);
    expect(await primerMovimiento(d, DIA_NUEVO)).toBe(DIA_ANTERIOR);
  });

  it('lo anulado después del corte cuenta y lo anulado en o antes no', async () => {
    await d[registrar](ANTES, DIA_ANTERIOR);
    expect(await primerMovimiento(d, DIA_NUEVO)).toBeNull();

    await d[registrar](DIA_ANTERIOR, DIA_NUEVO);
    expect(await primerMovimiento(d, DIA_NUEVO)).toBe(ANTES);
  });
});

describe('otra empresa', () => {
  it('no ve los movimientos ajenos', async () => {
    await d.pagar({ forma: 'cheque', fecha: ANTES });
    await d.aplicarNota('cargo', ANTES);
    await d.saldarDiferencia(ANTES);
    await d.reintegrar(ANTES);

    expect(await primerMovimiento(d, DIA_NUEVO, d.contextoAjeno)).toBeNull();
    expect(await primerMovimiento(d, DIA_NUEVO)).toBe(ANTES);
  });
});
