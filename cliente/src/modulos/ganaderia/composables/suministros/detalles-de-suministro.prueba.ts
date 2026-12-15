import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Suministro } from '../../servicios/suministros.api';
import { detallesDeSuministro, tituloDeSuministro } from './detalles-de-suministro';

const suministro: Suministro = {
  id: 's1',
  loteId: 'l1',
  loteCodigo: 'ENG-1',
  fecha: '2026-12-10',
  articuloId: 'a1',
  articuloCodigo: 'CON',
  articuloNombre: 'Concentrado',
  bodegaId: 'b1',
  cantidad: '3.000',
  kilos: '138.00',
  observaciones: null,
  documentoDeInventarioId: 'd1',
  estado: 'vigente',
  anuladoEn: null,
  motivoDeAnulacion: null,
};

beforeEach(() => setActivePinia(createPinia()));

describe('detalles del suministro', () => {
  it('el título dice qué alimento y a qué lote', () => {
    expect(tituloDeSuministro(suministro)).toBe('Concentrado a ENG-1');
  });

  it('muestra los kilos y la bodega solo si se conocen', () => {
    const etiquetas = (s: Suministro, bodega: string | null) => detallesDeSuministro(s, bodega).map((d) => d.etiqueta);
    expect(etiquetas(suministro, 'Central')).toEqual(['Fecha', 'Cantidad', 'Kilos', 'Bodega']);
    expect(etiquetas({ ...suministro, kilos: null }, null)).toEqual(['Fecha', 'Cantidad']);
  });

  it('un suministro anulado muestra el motivo', () => {
    const anulado = { ...suministro, estado: 'anulado' as const, motivoDeAnulacion: 'Se dio a otro lote' };
    expect(detallesDeSuministro(anulado, null).at(-1)?.valor).toBe('Se dio a otro lote');
  });
});
