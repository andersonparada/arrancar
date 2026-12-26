import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import {
  cobroAlEntregar,
  faltaPorCubrir,
  lineasConLote,
  lotesPedidos,
  reglasDeLaEntrega,
  resolverLotes,
  problemaDeLaEntrega,
  propuestaDeCobro,
  seCobraAlEntregar,
  textoDeEntregar,
  type CatalogoDeLaEntrega,
} from './edicion-de-entrega';

const pedido = (cambios: Partial<Venta> = {}) =>
  ({
    condicion: 'contado',
    total: '100.00',
    pagos: [
      { monto: '40.00', vigente: true },
      { monto: '10.00', vigente: false },
    ],
    lineas: [{ id: 'l1', productoId: 'p1', descripcion: 'Vacuna', cantidad: '2' }],
    ...cambios,
  }) as Venta;

const lote = (id: string, vence: string | null) => ({ id, codigo: id, fechaDeVencimiento: vence, disponible: '5' });

const catalogo = {
  hoy: '2026-05-10',
  productos: [{ id: 'p1', articuloId: 'a1', descarga: 'existencia' }],
  articulos: [
    {
      articuloId: 'a1',
      manejaLotes: true,
      lotes: [lote('sin', null), lote('viejo', '2026-05-09'), lote('pronto', '2026-06-01')],
    },
  ],
} as unknown as CatalogoDeLaEntrega;
const reglas = reglasDeLaEntrega(catalogo);

describe('entrega de un pedido', () => {
  it('calcula lo que falta sin contar pagos anulados', () => {
    expect(faltaPorCubrir(pedido())).toBe(6000);
    expect(seCobraAlEntregar(pedido())).toBe(true);
    expect(seCobraAlEntregar(pedido({ condicion: 'credito' }))).toBe(false);
  });

  it('ofrece los lotes vigentes, el que vence antes primero', () => {
    const lineas = lineasConLote(pedido(), catalogo);
    expect(lineas[0]!.lotes.map(({ id }) => id)).toEqual(['viejo', 'pronto', 'sin']);
    const elegidos = resolverLotes(lineas, {}, reglas);
    expect(lotesPedidos(lineas, elegidos)).toEqual({ lotes: [{ lineaId: 'l1', loteId: 'pronto', cantidad: '2' }] });
  });

  it('pide el lote y el cobro justo', () => {
    const lineas = lineasConLote(pedido(), catalogo);
    const elegidos = resolverLotes(lineas, {}, reglas);
    expect(problemaDeLaEntrega(pedido(), { cobrado: 6000, lineas, elegidos: {}, reglas })).toContain('Vacuna');
    expect(problemaDeLaEntrega(pedido(), { cobrado: 5000, lineas, elegidos, reglas })).toContain('exactamente');
    expect(problemaDeLaEntrega(pedido(), { cobrado: 6000, lineas, elegidos, reglas })).toBeNull();
    const mixto = pedido({ condicion: 'mixto' });
    expect(problemaDeLaEntrega(mixto, { cobrado: 0, lineas, elegidos, reglas })).toBeNull();
    expect(problemaDeLaEntrega(mixto, { cobrado: 7000, lineas, elegidos, reglas })).toContain('pasa');
  });
});

describe('el anticipo con un cheque rechazado', () => {
  it('no cuenta: falta el total del pedido', () => {
    const pagos = [{ monto: '40.00', vigente: true, chequeRechazado: true }] as Venta['pagos'];
    expect(faltaPorCubrir({ total: '100.00', pagos })).toBe(10_000);
  });
});

describe('lo que propone cobrar la entrega y lo que dice su botón', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const pagos = [{ monto: '40.00', vigente: true }] as Venta['pagos'];

  it('de contado propone todo lo que falta', () => {
    const contado = pedido({ pagos });
    expect(propuestaDeCobro(contado)).toBe(6000);
    expect(textoDeEntregar(contado, 6000)).toContain('Entregar y cobrar');
    expect(textoDeEntregar(contado, 6000)).toContain('60.00');
  });

  it('en mixto empieza vacío y dice «sin cobrar» hasta que se escribe un monto', () => {
    const mixto = pedido({ pagos, condicion: 'mixto' });
    expect(propuestaDeCobro(mixto)).toBe(0);
    expect(textoDeEntregar(mixto, 0)).toBe('Entregar sin cobrar');
    expect(textoDeEntregar(mixto, 2000)).toContain('20.00');
  });

  it('al crédito o ya pagado no hay nada que cobrar', () => {
    const credito = pedido({ pagos, condicion: 'credito' });
    expect(propuestaDeCobro(credito)).toBe(0);
    expect(textoDeEntregar(credito, 0)).toBe('Entregar el pedido');
    expect(textoDeEntregar(pedido({ pagos, total: '40.00' }), 0)).toBe('Entregar el pedido');
  });
});

describe('cobrar en la venta directa sin el permiso de vender sin turno', () => {
  const sinPermiso = { cobrarSinTurno: false, fiar: true };
  const directo = (cambios: Partial<Venta> = {}) => pedido({ turnoId: null, ...cambios });
  const nada = { cobrado: 0, lineas: [], elegidos: {}, reglas };

  it('de contado con saldo lo dice y no deja confirmar', () => {
    const cobro = cobroAlEntregar(directo(), sinPermiso);

    expect(cobro).toMatchObject({ seCobra: false, impide: true });
    expect(problemaDeLaEntrega(directo(), { ...nada, cobro })).toContain('exige un permiso especial');
  });

  it('en mixto deja entregar sin cobrar, si el crédito lo permite', () => {
    const mixto = directo({ condicion: 'mixto' });
    const cobro = cobroAlEntregar(mixto, sinPermiso);

    expect(cobro).toMatchObject({ seCobra: false, impide: false });
    expect(cobro.aviso).not.toBeNull();
    expect(problemaDeLaEntrega(mixto, { ...nada, cobro })).toBeNull();
    expect(textoDeEntregar(mixto, 0)).toBe('Entregar sin cobrar');
    expect(cobroAlEntregar(mixto, { ...sinPermiso, fiar: false }).impide).toBe(true);
  });

  it('no cambia nada con el permiso, en una caja con turno o si no hay saldo', () => {
    const libre = { seCobra: true, aviso: null, impide: false };

    expect(cobroAlEntregar(directo(), { ...sinPermiso, cobrarSinTurno: true })).toEqual(libre);
    expect(cobroAlEntregar(pedido({ turnoId: 't1' }), sinPermiso)).toEqual(libre);
    expect(cobroAlEntregar(directo({ total: '40.00' }), sinPermiso)).toMatchObject({ seCobra: false, aviso: null });
  });
});
