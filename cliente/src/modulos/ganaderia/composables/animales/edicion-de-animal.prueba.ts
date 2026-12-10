import { describe, expect, it } from 'vitest';
import type { FichaDeAnimal } from '../../servicios/animales.api';
import {
  cambioLaClase,
  datosDeAlta,
  datosDeAnimal,
  edicionDe,
  edicionDeAlta,
  edicionParaOtro,
  hoyEnIso,
} from './edicion-de-animal';

const ficha: FichaDeAnimal = {
  id: 'animal-1',
  arete: '0123',
  diio: null,
  nombre: 'Mariposa',
  especie: 'bovino',
  sexo: 'hembra',
  castrado: false,
  razaId: 'raza-1',
  razaNombre: 'Brahman',
  detalleDeRaza: null,
  fechaDeNacimiento: '2024-03-01',
  nacimientoEstimado: true,
  madreId: null,
  madreArete: null,
  padreId: null,
  padreArete: null,
  padreExterno: 'Toro de la finca vecina',
  proposito: 'leche',
  categoria: 'novilla',
  localidadId: 'finca-1',
  localidadNombre: 'La Esperanza',
  parcelaId: null,
  parcelaNombre: null,
  loteId: null,
  loteNombre: null,
  origen: 'inventario_inicial',
  propiedad: 'propio',
  propietario: null,
  porcentajePropio: null,
  fechaDeAlta: '2026-01-10',
  detalleDeOrigen: null,
  registroGenealogico: null,
  estado: 'en_hato',
  observaciones: null,
  categorias: [],
  ubicaciones: [],
  propiedades: [],
  fierros: [],
  cambiosDeIdentificacion: [],
};

describe('edición de animales', () => {
  it('escribe la fecha de hoy con ceros a la izquierda', () => {
    expect(hoyEnIso(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('un alta nueva empieza propia, hembra y con la fecha de hoy', () => {
    const edicion = edicionDeAlta('bubalino', '2026-12-08');
    expect(edicion).toMatchObject({
      especie: 'bubalino',
      sexo: 'hembra',
      propiedad: 'propio',
      fechaDeAlta: '2026-12-08',
    });
    expect(edicion.categoria).toBeNull();
  });

  it('manda lo vacío como null y deja que el servidor proponga la categoría', () => {
    const datos = datosDeAlta({ ...edicionDeAlta('bovino', '2026-12-08'), arete: ' 0045 ', localidadId: 'finca-1' });
    expect(datos).toMatchObject({ arete: '0045', diio: null, nombre: null, categoria: null, localidadId: 'finca-1' });
  });

  it('con padre del hato no manda el padre de fuera, y sin fecha de nacimiento no hay nacimiento estimado', () => {
    const edicion = { ...edicionDeAlta(), padreId: 'toro-1', padreExterno: 'Otro', nacimientoEstimado: true };
    const datos = datosDeAnimal(edicion);
    expect(datos.padreExterno).toBeNull();
    expect(datos.nacimientoEstimado).toBe(false);
  });

  it('un animal propio no lleva propietario ni porcentaje', () => {
    const datos = datosDeAlta({ ...edicionDeAlta(), propietario: 'Don Pedro', porcentajePropio: '50' });
    expect(datos).toMatchObject({ propietarioId: null, propietario: null, porcentajePropio: null });
  });

  it('en sociedad manda el porcentaje, y con un tercero elegido no manda el nombre escrito', () => {
    const edicion = {
      ...edicionDeAlta(),
      propiedad: 'en_sociedad' as const,
      propietarioId: 'tercero-1',
      propietario: 'Escrito',
      porcentajePropio: ' 60 ',
    };
    expect(datosDeAlta(edicion)).toMatchObject({
      propietarioId: 'tercero-1',
      propietario: null,
      porcentajePropio: '60',
    });
  });

  it('un fierro del catálogo no manda el fierro ajeno escrito', () => {
    const datos = datosDeAlta({ ...edicionDeAlta(), fierroId: 'f-1', fierroAjeno: 'X' });
    expect(datos.fierroAjeno).toBeNull();
  });

  it('al corregir, abre con lo guardado y avisa si cambia la especie o el sexo', () => {
    const edicion = edicionDe(ficha);
    expect(edicion).toMatchObject({ id: 'animal-1', arete: '0123', nombre: 'Mariposa', categoria: null });
    expect(cambioLaClase(edicion)).toBe(false);
    expect(cambioLaClase({ ...edicion, sexo: 'macho' })).toBe(true);
    expect(cambioLaClase({ ...edicion, especie: 'bubalino' })).toBe(true);
  });

  it('para cargar el siguiente animal de la tanda conserva lo que se repite y limpia lo que identifica', () => {
    const anterior = {
      ...edicionDeAlta('bovino', '2026-12-08'),
      arete: '0045',
      nombre: 'Lola',
      localidadId: 'finca-1',
      parcelaId: 'potrero-1',
      razaId: 'raza-1',
      proposito: 'leche' as const,
    };
    const siguiente = edicionParaOtro(anterior);
    expect(siguiente).toMatchObject({ arete: '', nombre: '', localidadId: 'finca-1', parcelaId: 'potrero-1' });
    expect(siguiente).toMatchObject({ razaId: 'raza-1', proposito: 'leche', fechaDeAlta: '2026-12-08' });
  });
});
