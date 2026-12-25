import { describe, expect, it } from 'vitest';
import type { EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeDocumentoDeVentaDeBaja, ReglaDeDocumentoDeVentaRegistrado } from './ventas-del-libro.js';

const evento = (datos: object): EventoParaRegla => ({
  id: 'e1',
  nombre: 'libro-de-ventas.documento_registrado',
  version: 1,
  datos,
  ocurridoEn: new Date('2026-12-20T12:00:00Z'),
});

const factura = {
  documentoId: 'd1',
  tipo: 'factura',
  clienteId: 'c1',
  fechaEmision: '2026-12-01',
  totalCentavos: 1_120_000,
  moneda: 'GTQ',
  destino: 'cuentas-por-cobrar',
  lineas: [{ conceptoDeIngresoId: 'maiz', baseCentavos: 1_000_000, ivaCentavos: 120_000 }],
  liquidacion: [],
};

const planear = (cambios: object = {}) =>
  new ReglaDeDocumentoDeVentaRegistrado().planear(evento({ ...factura, ...cambios }));

const montos = (plan: PlanDeHecho) =>
  plan.tipo === 'partida' ? plan.partida.lineas.map(({ rol, debe, haber }) => [rol, debe, haber]) : plan;

describe('el documento del Libro de ventas en la contabilidad', () => {
  it('carga Clientes por el total contra las ventas y el IVA débito', () => {
    expect(montos(planear())).toEqual([
      ['clientes', 1_120_000, 0],
      ['ingresos_por_ventas', 0, 1_000_000],
      ['iva_debito_fiscal', 0, 120_000],
    ]);
  });

  it('la nota de crédito va al revés', () => {
    expect(montos(planear({ tipo: 'nota_de_credito' }))).toEqual([
      ['clientes', 0, 1_120_000],
      ['ingresos_por_ventas', 1_000_000, 0],
      ['iva_debito_fiscal', 120_000, 0],
    ]);
  });

  const sinCartera = (...clases: [string, number][]) => ({
    destino: null,
    liquidacion: clases.map(([clase, montoCentavos]) => ({ clase, montoCentavos })),
  });

  it.each(['por_cobrar_sin_cartera', 'contado_banco'])('sin cartera, lo %s también carga Clientes', (clase) => {
    expect(montos(planear(sinCartera([clase, 1_120_000])))).toEqual(montos(planear()));
  });

  it.each(['rebaja_por_cobrar_sin_cartera', 'devuelto_banco'])('la nota sin cartera con %s va al revés', (clase) => {
    const nota = planear({ tipo: 'nota_de_credito', ...sinCartera([clase, 1_120_000]) });

    expect(montos(nota)).toEqual(montos(planear({ tipo: 'nota_de_credito' })));
  });

  it('sin cliente, Clientes queda sin tercero', () => {
    const plan = planear({ clienteId: null, ...sinCartera(['por_cobrar_sin_cartera', 1_120_000]) });

    expect(plan).toMatchObject({ partida: { lineas: [{ rol: 'clientes', clienteId: null }, {}, {}] } });
  });

  it.each([
    ['en efectivo', sinCartera(['valores_por_depositar', 1_120_000])],
    ['con tarjeta en parte', sinCartera(['contado_banco', 1_000_000], ['tarjeta_por_liquidar', 120_000])],
    ['sin contraprestación', sinCartera(['sin_contraprestacion', 1_120_000])],
    ['liquidado a medias', sinCartera(['por_cobrar_sin_cartera', 1_100_000])],
    ['en dólares', { moneda: 'USD' }],
    ['de un activo fijo', { tieneVentaDeActivo: true }],
    ['factura especial', { tipo: 'factura_especial_recibida' }],
    ['con otros montos', { totalCentavos: 1_130_000 }],
  ])('queda a la vista si es un documento %s', (_caso, cambios) => {
    expect(planear(cambios).tipo).toBe('sin_regla');
  });

  it('sin cartera y sin decir cómo se cobró, va entero a Clientes', () => {
    expect(montos(planear({ destino: null }))).toEqual(montos(planear()));
  });

  it.each([
    ['sin liquidar', { destino: null }],
    ['liquidado en parte', sinCartera(['por_cobrar_sin_cartera', 1_100_000])],
  ])('con retención (%s) queda a la vista y dice que es por la retención', (_caso, cambios) => {
    const plan = planear({ ...cambios, retencionesCentavos: 20_000 });

    expect(plan).toMatchObject({ tipo: 'sin_regla', detalle: expect.stringContaining('lleva una retención') });
  });

  it.each([
    ['liquidado a medias', sinCartera(['por_cobrar_sin_cartera', 1_100_000]), 'no suma el total'],
    ['un recibo', { destino: null, tipo: 'recibo' }, 'El recibo todavía no'],
  ])('sin retención, %s no la menciona', (_caso, cambios, motivo) => {
    const plan = planear(cambios);

    expect(plan).toMatchObject({ detalle: expect.stringContaining(motivo) });
    expect(plan).toMatchObject({ detalle: expect.not.stringContaining('retención') });
  });

  it('la venta de un activo fijo pide pasar el saldo a Clientes, no repetir la partida', () => {
    const plan = planear({ tipo: 'factura', tieneVentaDeActivo: true });

    expect(plan).toMatchObject({ detalle: expect.stringContaining('No repita la venta: pase ese saldo a Clientes') });
  });

  it('anulado se reversa en su fecha y eliminado se cancela', () => {
    const regla = new ReglaDeDocumentoDeVentaDeBaja();
    const anulado = regla.planear(evento({ documentoId: 'd1', fechaDeAnulacion: '2026-12-05' }));
    const eliminado = regla.planear(evento({ documentoId: 'd1' }));

    expect(anulado).toMatchObject({
      cancelacion: { fechaDelHecho: '2026-12-05', cancelacion: { forma: 'reversar' } },
    });
    expect(eliminado).toMatchObject({
      cancelacion: { fechaDelHecho: '2026-12-20', cancelacion: { forma: 'cancelar', sinVeto: true } },
    });
  });
});
