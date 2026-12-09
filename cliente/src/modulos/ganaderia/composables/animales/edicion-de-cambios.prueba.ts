import { describe, expect, it } from 'vitest';
import type { FichaDeAnimal } from '../../servicios/animales.api';
import {
  datosDeIdentificacion,
  datosDeReclasificacion,
  identificacionDe,
  reclasificacionDe,
} from './edicion-de-cambios';

const ficha = { arete: '0123', diio: null, proposito: 'leche' } as FichaDeAnimal;

describe('cambios del animal', () => {
  it('reclasificar parte del propósito actual y exige elegir la categoría', () => {
    const edicion = reclasificacionDe(ficha);
    expect(edicion).toMatchObject({ abierta: true, proposito: 'leche', categoria: null });
    expect(datosDeReclasificacion({ ...edicion, categoria: 'vaca' })).toMatchObject({ categoria: 'vaca' });
  });

  it('cambiar el arete parte del arete actual, y el DIIO vacío parte vacío', () => {
    expect(identificacionDe(ficha, 'arete').nuevo).toBe('0123');
    expect(identificacionDe(ficha, 'diio').nuevo).toBe('');
  });

  it('quitar el número manda null', () => {
    expect(datosDeIdentificacion({ ...identificacionDe(ficha, 'arete'), nuevo: '  ' }).nuevo).toBeNull();
  });
});
