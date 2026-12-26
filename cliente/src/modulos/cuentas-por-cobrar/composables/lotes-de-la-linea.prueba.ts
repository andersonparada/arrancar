import { describe, expect, it, vi } from 'vitest';
import type { LoteDelMostrador } from '../servicios/mostrador.api';
import {
  ajustarParte,
  cambiarEleccion,
  faltaEnLotes,
  problemaDeParte,
  type CambioDeLotes,
  type EleccionDeLotes,
  type ParteConLote,
  type ReglasDeLotes,
} from './lotes-de-la-linea';
import { detallesDePedido, parteEnPantalla } from './lotes-en-pantalla';

vi.mock('@/modulos/core/utilidades/formato', () => ({
  formatearCantidadDeInventario: (valor: string | number, unidad?: string) => `${Number(valor)} ${unidad ?? ''}`.trim(),
  formatearFecha: (valor: string) => valor,
}));

const lote = (id: string, fechaDeVencimiento: string | null, disponible = '5'): LoteDelMostrador => ({
  id,
  codigo: id,
  fechaDeVencimiento,
  disponible,
});
const reglas: ReglasDeLotes = { hoy: '2026-12-22', autoriza: false, sinExistencia: 'descarga_pendiente' };
const parte = (lotes: LoteDelMostrador[], cantidad = 8): ParteConLote => ({
  productoId: 'p',
  nombre: 'Queso',
  unidad: 'lb',
  cantidad: cantidad * 10_000,
  lotes,
});
const dos = parte([lote('a', '2027-01-01'), lote('b', '2027-02-01')]);

const ajustar = (de: ParteConLote, previa?: EleccionDeLotes, usado = new Map<string, number>()) =>
  ajustarParte(de, reglas, { previa, usado });
const tocar = (previa: EleccionDeLotes, cambio: CambioDeLotes, de = dos) =>
  ajustar(de, cambiarEleccion(previa, cambio));

describe('lo que se propone de cada lote', () => {
  it('llena en el orden en que vencen y deja en el último lo que no alcanza', () => {
    expect(ajustar(dos).reparto).toEqual({ a: '5', b: '3' });
    expect(ajustar(parte(dos.lotes, 12)).reparto).toEqual({ a: '5', b: '7' });
    expect(ajustar(dos, undefined, new Map([['a', 40_000]])).reparto).toEqual({ a: '1', b: '7' });
  });

  it('lo vencido no se propone', () => {
    expect(ajustar(parte([lote('viejo', '2026-12-01'), lote('a', null)], 2)).reparto).toEqual({ a: '2' });
  });

  it('sin ningún lote queda fuera de la lista solo si la empresa deja descargar después', () => {
    expect(ajustar(parte([])).fueraDeLista).toBe(true);
    const bloquea = { ...reglas, sinExistencia: 'bloquear' as const };
    const eleccion = ajustarParte(parte([]), bloquea, { previa: undefined, usado: new Map() });
    expect(problemaDeParte(parte([]), eleccion, bloquea)).toContain('no hay lotes');
  });
});

describe('lo que cambia la persona', () => {
  it('«todo de este» sigue la cantidad y lo escrito se conserva', () => {
    const deUno = tocar(ajustar(dos), { tipo: 'de_uno', loteId: 'b' });
    expect(deUno.reparto).toEqual({ b: '8' });
    expect(ajustar(parte(dos.lotes, 2), deUno).reparto).toEqual({ b: '2' });

    const escrito = tocar(ajustar(dos), { tipo: 'escribir', loteId: 'a', texto: '4' });
    expect(escrito.reparto).toEqual({ a: '4', b: '3' });
    expect(problemaDeParte(dos, escrito, reglas)).toContain('reparta exactamente 8 lb');
    expect(tocar(escrito, { tipo: 'proponer' }).reparto).toEqual({ a: '5', b: '3' });
  });

  it('«el lote no está en la lista» no pide reparto, y no se ofrece si solo quedan vencidos', () => {
    const fuera = tocar(ajustar(dos), { tipo: 'fuera', marcada: true });
    expect(fuera).toMatchObject({ fueraDeLista: true, reparto: {} });
    expect(problemaDeParte(dos, fuera, reglas)).toBeNull();

    const vencido = parte([lote('viejo', '2026-12-01')]);
    expect(tocar(ajustar(vencido), { tipo: 'fuera', marcada: true }, vencido).fueraDeLista).toBe(false);
  });
});

describe('cuál lote no alcanza', () => {
  const corta = parte([lote('S-12', null, '3')], 8);
  const aviso = (cambios: Partial<ReglasDeLotes>) => {
    const conEstas = { ...reglas, ...cambios };
    return faltaEnLotes(corta, ajustarParte(corta, conEstas, { previa: undefined, usado: new Map() }), conEstas);
  };

  it('si se bloquea dice cómo seguir; la cosecha solo con Cultivos', () => {
    expect(aviso({ sinExistencia: 'bloquear', conCultivos: true })).toBe(
      'El lote S-12 tiene 3 lb. Baje la cantidad, elija otro lote o, si falta anotar la cosecha, regístrela primero.',
    );
    expect(aviso({ sinExistencia: 'bloquear' })).toBe('El lote S-12 tiene 3 lb. Baje la cantidad o elija otro lote.');
  });

  it('si se deja por descargar dice qué se vende y hasta cuándo queda así', () => {
    const inicio = 'El lote S-12 tiene 3 lb. Puede sacar 8 lb de este lote: la venta quedará por descargar hasta que ';
    expect(aviso({ conCultivos: true })).toBe(`${inicio}registre la cosecha o corrija el lote.`);
    expect(aviso({})).toBe(`${inicio}corrija el lote o la existencia.`);
  });
});

describe('lo que se muestra de los lotes', () => {
  const mostrar = (de: ParteConLote, conCultivos: boolean) =>
    parteEnPantalla(de, ajustar(de), { ...reglas, conCultivos });

  it('pide revisar la siembra con Cultivos y dos o más lotes que se pueden sacar', () => {
    expect(mostrar(dos, true).revisarSiembra).toBe(true);
    expect(mostrar(dos, false).revisarSiembra).toBe(false);
    expect(mostrar(parte([lote('a', null)]), true).revisarSiembra).toBe(false);
    expect(mostrar(parte([lote('viejo', '2026-12-01'), lote('a', null)]), true).revisarSiembra).toBe(false);
  });

  it('en un pedido no se ofrecen ni se avisa de ellos', () => {
    const detalles = {
      p: { partes: [mostrar(dos, true)], aviso: 'El lote a tiene 5 lb.' },
      q: { partes: [], aviso: 'x' },
    };

    expect(detallesDePedido(detalles)).toEqual({
      p: { partes: [], aviso: null, lotesAlEntregar: true },
      q: { partes: [], aviso: 'x' },
    });
  });
});
