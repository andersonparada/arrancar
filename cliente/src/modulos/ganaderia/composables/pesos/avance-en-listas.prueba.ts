import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AnimalEnLista } from '../../servicios/animales.api';
import type { AvanceDelLote, LoteEnLista } from '../../servicios/lotes.api';
import { detallesDeAvanceDelLote, detallesDePesoDelAnimal, textoDeLlegadaALaMeta } from './avance-en-listas';

beforeEach(() => setActivePinia(createPinia()));

const animal = (cambios: Partial<AnimalEnLista> = {}) =>
  ({
    verPesos: true,
    ultimoPesoKg: null,
    fechaDelUltimoPeso: null,
    gananciaDiariaKg: null,
    ...cambios,
  }) as AnimalEnLista;

const avanceVacio: AvanceDelLote = {
  pesoPromedioKg: null,
  fechaDelUltimoPeso: null,
  gananciaDiariaKg: null,
  porcentajeDeLaMetaDePeso: null,
  porcentajeDeLaMetaDeGanancia: null,
  proyeccion: null,
};
const lote = (cambios: Partial<LoteEnLista> = {}, avance: Partial<AvanceDelLote> = {}) =>
  ({
    pesoMetaKg: '350.00',
    gdpMetaKg: '0.800',
    estado: 'abierto',
    ...cambios,
    avance: { ...avanceVacio, ...avance },
  }) as LoteEnLista;

describe('último peso del animal en el hato', () => {
  it('dice «Sin pesar» y nada más si nunca se pesó', () => {
    expect(detallesDePesoDelAnimal(animal(), 'kg')).toEqual([{ etiqueta: 'Último peso', valor: 'Sin pesar' }]);
  });

  it('sin permiso de ver pesajes no dice nada, ni «Sin pesar»', () => {
    expect(detallesDePesoDelAnimal(animal({ verPesos: false }), 'kg')).toEqual([]);
  });

  it('muestra el peso con su fecha y la ganancia en la unidad de la empresa', () => {
    const detalles = detallesDePesoDelAnimal(
      animal({ ultimoPesoKg: '400.00', fechaDelUltimoPeso: '2026-12-01', gananciaDiariaKg: 1 }),
      'lb',
    );
    expect(detalles[0]?.valor).toContain('881.85');
    expect(detalles[0]?.valor).toContain('·');
    expect(detalles[1]?.valor).toContain('2.205');
  });

  it('con poca distancia entre pesajes la ganancia es una raya', () => {
    const detalles = detallesDePesoDelAnimal(
      animal({ ultimoPesoKg: '400.00', fechaDelUltimoPeso: '2026-12-01' }),
      'kg',
    );
    expect(detalles[1]?.valor).toBe('—');
  });
});

describe('avance del lote en la lista', () => {
  it('un plan sin pesajes dice «Sin pesar»', () => {
    expect(detallesDeAvanceDelLote(lote(), 'kg')).toEqual([{ etiqueta: 'Peso promedio', valor: 'Sin pesar' }]);
  });

  it('sin permiso de ver pesajes (avance nulo) el plan no dice «Sin pesar»', () => {
    const oculto = { ...lote(), avance: null };
    expect(detallesDeAvanceDelLote(oculto, 'kg')).toEqual([]);
    expect(textoDeLlegadaALaMeta(oculto)).toBe('');
  });

  it('un lote sin plan ni pesajes no muestra nada', () => {
    expect(detallesDeAvanceDelLote(lote({ pesoMetaKg: null, gdpMetaKg: null }), 'kg')).toEqual([]);
  });

  it('muestra los porcentajes de la meta ya calculados por el servidor', () => {
    const detalles = detallesDeAvanceDelLote(
      lote(
        {},
        {
          pesoPromedioKg: 245,
          gananciaDiariaKg: 0.64,
          porcentajeDeLaMetaDePeso: 70,
          porcentajeDeLaMetaDeGanancia: 80,
          proyeccion: { dias: 1, fecha: '2027-03-14' },
        },
      ),
      'kg',
    );
    expect(detalles.map((d) => d.etiqueta)).toEqual(['Peso promedio', 'Ganancia diaria', 'Llega a la meta']);
    expect(detalles[0]?.valor).toContain('70 % de la meta');
    expect(detalles[1]?.valor).toContain('80 % de la meta');
    expect(detalles[2]?.valor).toContain('(en 1 día)');
  });

  it('si ya alcanzó la meta lo dice, y un lote cerrado no proyecta', () => {
    const alcanzado = lote({}, { pesoPromedioKg: 360, proyeccion: { dias: 0, fecha: '2026-12-01' } });
    expect(textoDeLlegadaALaMeta(alcanzado)).toBe('Ya alcanzó el peso meta');
    expect(textoDeLlegadaALaMeta({ ...alcanzado, estado: 'cerrado' })).toBe('');
  });
});
