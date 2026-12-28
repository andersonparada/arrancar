import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import type { AnimalElegible } from '../traslados/seleccion-de-animales';
import { retirosDeLoElegido } from './retiro-al-elegir';

const retiro = (cambios: Partial<AnimalEnRetiro>): AnimalEnRetiro => ({
  animalId: null,
  arete: null,
  localidadId: 'finca',
  retiroDeLecheHasta: null,
  retiroDeCarneHasta: '2026-12-31',
  ...cambios,
});

const animal = { id: 'a1', arete: '0123' } as AnimalElegible;
const venta = { fecha: '2026-12-27', porCabezas: false, animales: [animal], lineas: [] };

describe('retiro de carne al elegir qué se vende', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('avisa del animal marcado y no de los demás', () => {
    const avisos = retirosDeLoElegido(venta, [retiro({ animalId: 'a1' }), retiro({ animalId: 'a2' })]);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('0123');
    expect(avisos[0]).toContain('retiro de carne');
  });

  it('avisa del lote elegido', () => {
    const cabezas = { ...venta, porCabezas: true, animales: [], lineas: [{ loteId: 'l1' }] };
    const enRetiro = [retiro({ loteId: 'l1', loteCodigo: 'P-1' }), retiro({ loteId: 'l2', loteCodigo: 'P-2' })];

    expect(retirosDeLoElegido(cabezas, enRetiro)).toEqual([expect.stringContaining('El lote P-1')]);
  });

  it('no avisa si la venta es posterior al retiro', () => {
    expect(retirosDeLoElegido({ ...venta, fecha: '2027-01-01' }, [retiro({ animalId: 'a1' })])).toEqual([]);
  });
});
