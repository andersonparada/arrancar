import { describe, expect, it } from 'vitest';
import type { Potrero } from '../../servicios/potreros.api';
import { datosDePotrero, edicionDePotrero } from './edicion-de-potrero';

const potrero: Potrero = {
  parcelaId: 'p-1',
  codigo: 'P-01',
  nombre: 'Potrero del río',
  activo: true,
  localidadId: 'f-1',
  localidadNombre: 'La Loma',
  superficieUtilM2: '20000.00',
  tipoDePasto: 'Estrella',
  fuenteDeAgua: 'Río',
  capacidadUa: '12.50',
  diasDeDescanso: 30,
  observaciones: 'Cerca nueva.',
  cabezas: 8,
  unidadesAnimal: 8,
  cargaUaPorHa: 4,
  dePastoreo: true,
};

describe('edición de potreros', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDePotrero(edicionDePotrero(potrero))).toEqual({
      tipoDePasto: 'Estrella',
      fuenteDeAgua: 'Río',
      capacidadUa: '12.50',
      diasDeDescanso: 30,
      observaciones: 'Cerca nueva.',
    });
  });

  it('lo que se deja vacío se manda como null', () => {
    const vacio = { ...potrero, tipoDePasto: null, capacidadUa: null, diasDeDescanso: null, observaciones: null };
    expect(datosDePotrero(edicionDePotrero(vacio))).toMatchObject({
      tipoDePasto: null,
      capacidadUa: null,
      diasDeDescanso: null,
      observaciones: null,
    });
  });

  it('muestra el nombre del potrero que se edita', () => {
    expect(edicionDePotrero(potrero)).toMatchObject({ abierta: true, parcelaId: 'p-1', nombre: 'Potrero del río' });
  });
});
