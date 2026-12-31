import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';
import {
  alcanzaHoy,
  errorDeCada,
  impedimento,
  lineasPorEnvio,
  pedidoDe,
  resumenDeResultados,
  textoDelIngrediente,
  avisoDelCambio,
} from './logica-por-descargar';

const linea = (cambios: Partial<LineaPorDescargar> = {}): LineaPorDescargar => ({
  lineaId: 'l1',
  ventaId: 'v1',
  numeroImpreso: 'CV-000001',
  fecha: '2026-03-01',
  fechaDeDescarga: '2026-03-05',
  cajaId: 'c1',
  caja: 'Tienda',
  productoId: 'p1',
  descripcion: 'Queso',
  cantidad: '2',
  dias: 3,
  problema: null,
  bodega: { id: 'b1', nombre: 'Central' },
  unidad: 'lb',
  disponible: '5',
  manejaLotes: true,
  total: '50.00',
  clienteId: null,
  nombreDelCliente: 'Cliente de mostrador',
  vendidaPor: 'u1',
  lotesVendidos: [],
  lotes: [
    { id: 'viejo', codigo: 'A', fechaDeVencimiento: '2026-03-04', disponible: '2' },
    { id: 'bueno', codigo: 'B', fechaDeVencimiento: '2026-03-05', disponible: '3' },
  ],
  ...cambios,
});

describe('bandeja «Por descargar»', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice qué impide mandar una línea', () => {
    expect(impedimento(linea(), { bueno: '2' })).toBeNull();
    expect(impedimento(linea(), {})).toBe('Elija de qué lotes sale.');
    expect(impedimento(linea({ lotes: [] }), {})).toContain('No hay lotes');
    expect(impedimento(linea({ problema: 'caja_sin_bodega' }), { bueno: '2' })).toContain('no tiene bodega');
    expect(impedimento(linea({ manejaLotes: false }), {})).toBeNull();
  });

  it('manda los lotes repartidos, sin autorización hasta que se pida', () => {
    expect(pedidoDe(linea(), { bueno: '2' })).toMatchObject({ lotes: [{ loteId: 'bueno', cantidad: '2' }] });
    expect(pedidoDe(linea({ manejaLotes: false }), { bueno: '2' }).lotes).toEqual([]);
  });

  it('parte el envío y resume lo que falló por línea', () => {
    expect(lineasPorEnvio([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
    const resultados = [
      { lineaId: 'a', descargada: true, codigo: null, mensaje: null },
      { lineaId: 'b', descargada: false, codigo: 'sin_existencia', mensaje: 'No alcanza.' },
    ];
    expect(resumenDeResultados(resultados)).toMatchObject({ conFallas: true });
    expect(errorDeCada(resultados)).toEqual({ b: 'No alcanza.' });
  });
});

describe('lo que se hace al momento', () => {
  const base = { renglonId: 'r', articuloId: 'a', alternativas: [] };
  const vainilla = { ...base, nombre: 'Vainilla', cantidad: '3.0000', unidad: 'oz', disponible: '0.0000' };
  const banano = { ...base, nombre: 'Banano', cantidad: '1.0000', unidad: null, disponible: '4.0000' };
  const split = { manejaLotes: true, lotes: [], problema: null, ingredientes: [banano, vainilla] };

  it('alcanza solo si alcanza cada ingrediente y no pide lotes', () => {
    expect(alcanzaHoy(split as unknown as LineaPorDescargar)).toBe(false);
    expect(impedimento(split as unknown as LineaPorDescargar, {})).toBeNull();
    expect(textoDelIngrediente(vainilla)).toMatch(/^Falta Vainilla/);
    expect(textoDelIngrediente(banano)).toMatch(/^Banano: lleva 1/);
  });
});

describe('el aviso al cambiar un ingrediente', () => {
  it('no promete que se puede descargar si todavía falta', () => {
    const falta = { ingredientes: [{ cantidad: '22.5', disponible: '20' }] } as never;
    const alcanza = { ingredientes: [{ cantidad: '2', disponible: '20' }] } as never;

    expect(avisoDelCambio(falta)).toContain('todavía falta');
    expect(avisoDelCambio(alcanza)).toContain('Ya puede descargar');
  });
});
