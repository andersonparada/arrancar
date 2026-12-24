import { describe, expect, it } from 'vitest';
import { COLUMNAS_DEL_LIBRO } from '../../dominio/libro/columnas-del-libro.js';
import type { TipoDeLibro } from '../../dominio/libro/tipo-de-libro.js';
import type { FilaDelLibro } from '../../dominio/libro/fila-del-libro.js';
import { columnasDeLaTabla } from './columnas-de-la-tabla.js';

const fila = { fecha: '2026-11-02', serie: 'A', numero: '1' } as FilaDelLibro;
const TIPOS = Object.keys(COLUMNAS_DEL_LIBRO) as TipoDeLibro[];

describe('las columnas del PDF del libro', () => {
  it.each(TIPOS)('en el libro %s la fecha sale dd/mm/aaaa y el documento no se recorta', (tipo) => {
    const columnas = columnasDeLaTabla(tipo);
    const fecha = columnas.find(({ titulo }) => titulo === 'Fecha')!;

    expect(fecha.texto!(fila)).toBe('02/11/2026');
    expect(columnas.filter(({ completo }) => completo).map(({ titulo }) => titulo)).toEqual(['Serie', 'Número', 'NIT']);
    expect(columnas.every(({ ancho }) => ancho > 0)).toBe(true);
  });
});
