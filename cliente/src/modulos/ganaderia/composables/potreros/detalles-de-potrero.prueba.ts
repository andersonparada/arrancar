import { describe, expect, it } from 'vitest';
import { estaLleno } from './detalles-de-potrero';
import { opcionesDeFincas } from './usar-potreros';
import type { Potrero } from '../../servicios/potreros.api';

const potrero = (extra: Partial<Potrero>): Potrero => ({
  parcelaId: 'p-1',
  codigo: 'P-01',
  nombre: 'Potrero 1',
  activo: true,
  localidadId: 'f-1',
  localidadNombre: 'La Loma',
  superficieUtilM2: null,
  tipoDePasto: null,
  fuenteDeAgua: null,
  capacidadUa: null,
  diasDeDescanso: null,
  observaciones: null,
  cabezas: 0,
  unidadesAnimal: 0,
  cargaUaPorHa: null,
  dePastoreo: true,
  ...extra,
});

describe('potreros', () => {
  it('está sobre la capacidad solo si tiene capacidad y la pasa', () => {
    expect(estaLleno(potrero({ capacidadUa: '10.00', unidadesAnimal: 10.5 }))).toBe(true);
    expect(estaLleno(potrero({ capacidadUa: '10.00', unidadesAnimal: 10 }))).toBe(false);
    expect(estaLleno(potrero({ capacidadUa: null, unidadesAnimal: 50 }))).toBe(false);
  });

  it('las fincas para filtrar salen de los potreros, sin repetir y por nombre', () => {
    const fincas = opcionesDeFincas([
      potrero({ localidadId: 'f-2', localidadNombre: 'Zacapa' }),
      potrero({ localidadId: 'f-1', localidadNombre: 'Álamos' }),
      potrero({ localidadId: 'f-2', localidadNombre: 'Zacapa' }),
    ]);
    expect(fincas).toEqual([
      { valor: null, texto: 'Todas las fincas' },
      { valor: 'f-1', texto: 'Álamos' },
      { valor: 'f-2', texto: 'Zacapa' },
    ]);
  });
});
