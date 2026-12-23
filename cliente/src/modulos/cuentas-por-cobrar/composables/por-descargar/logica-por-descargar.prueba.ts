import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';
import {
  errorDeCada,
  impedimento,
  lineasPorEnvio,
  lotePropuesto,
  lotesAElegir,
  loteVencidoDe,
  resumenDeResultados,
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
  lotes: [
    { id: 'viejo', codigo: 'A', fechaDeVencimiento: '2026-03-04', disponible: '2' },
    { id: 'bueno', codigo: 'B', fechaDeVencimiento: '2026-03-05', disponible: '3' },
  ],
  ...cambios,
});

describe('bandeja «Por descargar»', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('compara el vencimiento con la fecha de descarga, no con la de la venta', () => {
    expect(lotePropuesto(linea())).toBe('bueno');
    expect(loteVencidoDe(linea(), 'viejo')?.codigo).toBe('A');
    expect(loteVencidoDe(linea(), 'bueno')).toBeNull();
  });

  it('solo deja elegir un vencido si la empresa permite autorizarlo', () => {
    expect(lotesAElegir(linea(), false)[0]?.deshabilitada).toBe(true);
    expect(lotesAElegir(linea(), true)[0]?.deshabilitada).toBe(false);
  });

  it('dice qué impide mandar una línea', () => {
    expect(impedimento(linea(), 'bueno')).toBeNull();
    expect(impedimento(linea(), null)).toBe('Elija el lote.');
    expect(impedimento(linea({ lotes: [] }), null)).toContain('No hay lotes');
    expect(impedimento(linea({ problema: 'caja_sin_bodega' }), 'bueno')).toContain('no tiene bodega');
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
