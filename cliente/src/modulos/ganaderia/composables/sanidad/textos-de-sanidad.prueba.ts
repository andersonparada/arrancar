import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Aplicacion } from '../../servicios/aplicaciones.api';
import {
  accionParaCorregir,
  detalleDeAplicacion,
  textoDeRetiroDeCarne,
  textoDeRetiroDeLeche,
} from './textos-de-sanidad';

const aplicacion: Aplicacion = {
  id: 'ap1',
  animalId: 'a1',
  arete: '101',
  fecha: '2026-12-01',
  productoId: 'p1',
  productoNombre: 'Ivermectina',
  motivo: null,
  dosis: null,
  unidadDeDosis: null,
  via: null,
  aplicadoPor: null,
  retiroDeLecheHasta: null,
  retiroDeCarneHasta: '2026-12-29',
  jornadaId: null,
  documentoDeInventarioId: null,
  estado: 'vigente',
  anuladoEn: null,
  motivoDeAnulacion: null,
};

beforeEach(() => setActivePinia(createPinia()));

describe('textos de sanidad', () => {
  it('el detalle omite lo que no se anotó', () => {
    expect(detalleDeAplicacion(aplicacion)).toBe('');
    expect(detalleDeAplicacion({ ...aplicacion, via: 'oral', aplicadoPor: 'Juan' })).toBe('Oral · aplicó Juan');
  });

  it('el detalle junta dosis con su unidad, vía y motivo', () => {
    const texto = detalleDeAplicacion({
      ...aplicacion,
      dosis: '5.000',
      unidadDeDosis: 'ml',
      via: 'intramuscular',
      motivo: 'Campaña',
    });
    expect(texto).toContain('ml');
    expect(texto).toContain('Intramuscular · Campaña');
  });

  it('las que descargaron inventario se anulan y las demás se eliminan; las anuladas no se tocan', () => {
    expect(accionParaCorregir(aplicacion)).toBe('eliminar');
    expect(accionParaCorregir({ ...aplicacion, documentoDeInventarioId: 'doc1' })).toBe('anular');
    expect(accionParaCorregir({ ...aplicacion, retiroDeHuevosHasta: '2026-12-01' })).toBe('anular');
    expect(accionParaCorregir({ ...aplicacion, estado: 'anulada' })).toBeNull();
  });

  it('el último día del retiro cuenta: los textos dicen «inclusive»', () => {
    expect(textoDeRetiroDeLeche('2026-12-29')).toMatch(/hasta el .*29.* inclusive$/);
    expect(textoDeRetiroDeCarne('2026-12-29')).toMatch(/inclusive$/);
  });
});
