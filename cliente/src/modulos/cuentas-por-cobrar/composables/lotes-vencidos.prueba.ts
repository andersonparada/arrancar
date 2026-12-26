import { describe, expect, it, vi } from 'vitest';
import type { ExistenciasDelMostrador, LoteDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import { catalogoDe, estadoDeProducto } from './existencias-del-mostrador';
import { ajustarLotes, avisosDeLineas, problemaDeLotes } from './lineas-contra-existencia';
import { opcionesDeLotes } from './lotes-en-pantalla';

vi.mock('@/modulos/core/utilidades/formato', () => ({
  formatearCantidadDeInventario: (valor: string | number, unidad?: string) => `${Number(valor)} ${unidad ?? ''}`.trim(),
  formatearFecha: (valor: string) => valor,
}));

const HOY = '2026-12-22';
const queso: ProductoDelMostrador = {
  id: 'queso',
  nombre: 'Queso',
  codigo: null,
  tipo: 'articulo',
  precio: '10.00',
  categoriaDeVenta: null,
  activo: true,
  articuloId: 'a-queso',
  descarga: 'existencia',
  componentes: [],
};
const catalogo = catalogoDe([queso]);

const lote = (id: string, fechaDeVencimiento: string | null): LoteDelMostrador => ({
  id,
  codigo: id,
  fechaDeVencimiento,
  disponible: '3.0000',
});

const existencias = (...lotes: LoteDelMostrador[]): ExistenciasDelMostrador => ({
  cajaId: 'c',
  controlaExistencias: true,
  hoy: HOY,
  diasDeAviso: 30,
  sinExistencia: 'descarga_pendiente',
  problema: null,
  bodega: { id: 'b', nombre: 'Tienda' },
  articulos: [{ articuloId: 'a-queso', unidad: 'lb', disponible: '9.0000', manejaLotes: true, lotes }],
});

const linea = (loteId?: string) => ({
  productoId: 'queso',
  nombre: 'Queso',
  precioEnCentavos: 1000,
  cantidad: '1',
  descuento: null,
  ...(loteId
    ? { lotes: [{ productoId: 'queso', modo: 'de_uno' as const, reparto: { [loteId]: '1' }, fueraDeLista: false }] }
    : {}),
});

/** El lote que queda propuesto o conservado en la primera línea. */
const loteDe = (lineas: ReturnType<typeof ajustarLotes>) => Object.keys(lineas[0]!.lotes![0]!.reparto)[0] ?? null;

const ayer = lote('ayer', '2026-12-21');

describe('lotes vencidos en el mostrador', () => {
  it('preselecciona el primero sin vencer, incluso el que vence hoy', () => {
    const ajustadas = ajustarLotes([linea()], catalogo, existencias(ayer, lote('hoy', HOY), lote('sin', null)));

    expect(loteDe(ajustadas)).toBe('hoy');
    expect(loteDe(ajustarLotes([linea('ayer')], catalogo, existencias(ayer, lote('sin', null))))).toBe('sin');
  });

  it('el vencido se ve apagado y no cuenta como disponible', () => {
    const datos = existencias(ayer, lote('lejano', '2027-06-01'));

    expect(opcionesDeLotes([ayer], { unidad: 'lb', hoy: HOY })[0]).toMatchObject({
      texto: 'Lote ayer (hay 3 lb) · Vencido el 2026-12-21',
      deshabilitada: true,
    });
    expect(estadoDeProducto(queso, catalogo, { existencias: datos }).nota).toBe('Hay 3 lb');
  });

  it('con solo vencidos no elige ninguno y lo dice', () => {
    const datos = existencias(ayer);

    expect(loteDe(ajustarLotes([linea('ayer')], catalogo, datos))).toBeNull();
    expect(problemaDeLotes([linea()], catalogo, datos)).toContain('Solo queda producto vencido');
    expect(avisosDeLineas([linea()], catalogo, datos).queso).toContain('Solo queda producto vencido');
    expect(estadoDeProducto(queso, catalogo, { existencias: datos }).bloqueo).toContain('Solo queda producto vencido');
  });

  it('avisa del que está por vencer', () => {
    const datos = existencias(lote('pronto', '2027-01-21'), lote('lejano', '2027-01-22'));

    expect(avisosDeLineas([linea('pronto')], catalogo, datos).queso).toContain('por vencer');
    expect(avisosDeLineas([linea('lejano')], catalogo, datos).queso).toBeUndefined();
  });
});
