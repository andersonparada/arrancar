import { describe, expect, it } from 'vitest';
import type { Animal, FichaDeAnimal } from '../../servicios/animales.api';
import {
  ANIMALES_POR_PAGINA,
  consultaDelHato,
  consultaDeContadores,
  etiquetasDeAnimal,
  filtrosVacios,
  hayFiltros,
  resumenDeCabezas,
  tituloDeAnimal,
} from './filtros-del-hato';
import { detallesDeTarjeta } from './detalles-de-animal';
import { lineaDeTiempo } from './linea-de-tiempo';

const animal = (cambios: Partial<Animal> = {}): Animal => ({
  id: 'a-1',
  arete: '0123',
  diio: null,
  nombre: null,
  especie: 'bovino',
  sexo: 'hembra',
  castrado: false,
  razaId: null,
  razaNombre: null,
  detalleDeRaza: null,
  fechaDeNacimiento: null,
  nacimientoEstimado: false,
  madreId: null,
  madreArete: null,
  padreId: null,
  padreArete: null,
  padreExterno: null,
  proposito: 'cria',
  categoria: 'vaca',
  localidadId: 'f-1',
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
  ...cambios,
});

describe('filtros del hato', () => {
  it('pide solo lo que se eligió y trae una página', () => {
    const consulta = consultaDelHato({ ...filtrosVacios(), texto: ' 012 ', especie: 'bovino' });
    expect(consulta).toMatchObject({ texto: '012', especie: 'bovino', limite: ANIMALES_POR_PAGINA });
    expect(consulta.localidadId).toBeUndefined();
    expect(consulta.desplazamiento).toBeUndefined();
  });

  it('el potrero solo se pide si hay finca elegida', () => {
    expect(consultaDelHato({ ...filtrosVacios(), parcelaId: 'p-1' }).parcelaId).toBeUndefined();
    expect(consultaDelHato({ ...filtrosVacios(), localidadId: 'f-1', parcelaId: 'p-1' }).parcelaId).toBe('p-1');
  });

  it('la página siguiente se pide con el desplazamiento', () => {
    expect(consultaDelHato(filtrosVacios(), 100).desplazamiento).toBe(100);
  });

  it('sabe si hay algo filtrado', () => {
    expect(hayFiltros(filtrosVacios())).toBe(false);
    expect(hayFiltros({ ...filtrosVacios(), texto: ' ' })).toBe(false);
    expect(hayFiltros({ ...filtrosVacios(), propiedad: 'propio' })).toBe(true);
  });

  it('los contadores usan los filtros del hato salvo la categoría y sin paginar', () => {
    const consulta = consultaDeContadores({ ...filtrosVacios(), especie: 'bovino', categoria: 'vaca', texto: ' 01 ' });
    expect(consulta).toEqual({ texto: '01', especie: 'bovino' });
    expect(consulta).not.toHaveProperty('limite');
    expect(consulta).not.toHaveProperty('desplazamiento');
  });

  it('la tarjeta oculta la especie si la empresa maneja una sola', () => {
    const etiquetas = (conEspecie: boolean) => detallesDeTarjeta(animal(), conEspecie).map((d) => d.etiqueta);
    expect(etiquetas(true)).toContain('Especie');
    expect(etiquetas(false)).not.toContain('Especie');
  });

  it('titula con el arete, o el nombre, o avisa que falta el arete', () => {
    expect(tituloDeAnimal(animal())).toBe('0123');
    expect(tituloDeAnimal(animal({ arete: null, nombre: 'Mariposa' }))).toBe('Mariposa');
    expect(tituloDeAnimal(animal({ arete: null }))).toBe('Sin arete');
  });

  it('marca lo que el operador debe notar', () => {
    expect(etiquetasDeAnimal(animal({ arete: null, propiedad: 'de_tercero' }))).toEqual(['Sin arete', 'Ajeno']);
    expect(etiquetasDeAnimal(animal())).toEqual([]);
  });

  it('resume las cabezas en singular, plural o «o más»', () => {
    expect(resumenDeCabezas(1, false)).toBe('1 cabeza');
    expect(resumenDeCabezas(23, false)).toBe('23 cabezas');
    expect(resumenDeCabezas(100, true)).toBe('100 o más cabezas');
  });
});

describe('línea de tiempo del animal', () => {
  const ficha: FichaDeAnimal = {
    ...animal({ fechaDeAlta: '2026-01-10' }),
    categorias: [
      { id: 'c1', desde: '2026-01-10', hasta: '2026-06-01', categoria: 'novilla', proposito: 'cria', motivo: 'alta' },
      { id: 'c2', desde: '2026-06-01', hasta: null, categoria: 'vaca', proposito: 'leche', motivo: 'primer_parto' },
    ],
    ubicaciones: [
      {
        id: 'u1',
        desde: '2026-01-10',
        hasta: null,
        localidadId: 'f-1',
        localidadNombre: 'La Esperanza',
        parcelaId: null,
        parcelaNombre: null,
      },
    ],
    propiedades: [
      {
        id: 'p1',
        desde: '2026-01-10',
        hasta: null,
        propiedad: 'propio',
        propietarioId: null,
        propietario: null,
        porcentajePropio: null,
        motivo: 'alta',
      },
    ],
    fierros: [{ id: 'fi1', fecha: '2026-02-01', fierroId: 'x', fierroNombre: 'La Ceiba', fierroAjeno: null }],
    cambiosDeIdentificacion: [
      { id: 'ci1', fecha: '2026-03-01', campo: 'arete', anterior: '0100', nuevo: '0123', motivo: 'perdida' },
    ],
  };

  it('junta los historiales del más reciente al más antiguo', () => {
    const titulos = lineaDeTiempo(ficha).map((evento) => evento.titulo);
    expect(titulos).toEqual([
      'Vaca',
      'Arete: 0100 → 0123',
      'Fierro: La Ceiba',
      'Ubicación inicial',
      'Categoría inicial: Novilla',
      'Entró al hato',
    ]);
  });

  it('la propiedad propia del alta no es noticia, pero un cambio sí', () => {
    const cambiada = {
      ...ficha,
      propiedades: [
        ...ficha.propiedades,
        {
          id: 'p2',
          desde: '2026-04-01',
          hasta: null,
          propiedad: 'en_sociedad' as const,
          propietarioId: null,
          propietario: 'Don Pedro',
          porcentajePropio: '60.00',
          motivo: 'compra_de_la_parte' as const,
        },
      ],
    };
    const eventos = lineaDeTiempo(cambiada).filter((evento) => evento.tipo === 'propiedad');
    expect(eventos).toHaveLength(1);
    expect(eventos[0]?.detalle).toBe('Don Pedro · 60.00 % de la empresa · Compra de la parte');
  });
});
