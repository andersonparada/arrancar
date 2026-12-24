import { describe, expect, it } from 'vitest';
import type { Conteo, LineaDeConteo } from '../../servicios/conteos.api';
import {
  advertenciaDeLaCantidad,
  armarLectura,
  conLineaContada,
  errorDeLaCantidad,
  filtrarLineas,
  lineasDeLaEntrada,
  lineasDelCodigo,
  porcentajeContado,
  resumenDeDiferencias,
  textoDeAvance,
} from './lineas-de-conteo';

const linea = (datos: Partial<LineaDeConteo>): LineaDeConteo => ({
  articuloId: 'a1',
  articuloCodigo: 'ART-1',
  articuloCodigoDeBarras: null,
  articuloNombre: 'Alimento',
  loteId: null,
  loteCodigo: null,
  unidadBaseNombre: 'Quintal',
  existenciaTeorica: '10.0000',
  existenciaAlCerrar: null,
  contado: null,
  diferencia: null,
  leidoPorCodigo: false,
  observacion: null,
  ...datos,
});

const resumen = { esperados: 3, contados: 1, pendientes: 2, conDiferencia: 0 };
const conteo = (lineas: LineaDeConteo[]): Conteo => ({ lineas, resumen }) as Conteo;

describe('lineasDelCodigo', () => {
  it('encuentra el artículo también por su código de barras', () => {
    const lineas = [linea({ articuloCodigo: 'A-01', articuloCodigoDeBarras: '7501055301234' })];
    expect(lineasDelCodigo(lineas, '7501055301234')).toHaveLength(1);
  });

  const lineas = [
    linea({ loteId: 'l1', loteCodigo: 'L-1' }),
    linea({ loteId: 'l2', loteCodigo: 'L-2' }),
    linea({ articuloId: 'a2', articuloCodigo: 'ART-2' }),
  ];
  it('encuentra todas las líneas del artículo sin importar mayúsculas', () => {
    expect(lineasDelCodigo(lineas, ' art-1 ')).toHaveLength(2);
    expect(lineasDelCodigo(lineas, 'ART-2')).toHaveLength(1);
  });
  it('un código desconocido o vacío no encuentra nada', () => {
    expect(lineasDelCodigo(lineas, '7501')).toEqual([]);
    expect(lineasDelCodigo(lineas, '  ')).toEqual([]);
  });
});

describe('filtrarLineas', () => {
  const lineas = [
    linea({ articuloId: 'b', articuloNombre: 'Sal mineral', articuloCodigo: 'S1', contado: '3.0000' }),
    linea({ articuloId: 'c', articuloNombre: 'Árbol injerto', articuloCodigo: 'A9' }),
    linea({ articuloId: 'd', articuloNombre: 'Cuerda', articuloCodigo: 'C2' }),
  ];
  it('separa pendientes de contadas y ordena por nombre', () => {
    expect(filtrarLineas(lineas, 'pendientes', '').map((l) => l.articuloId)).toEqual(['c', 'd']);
    expect(filtrarLineas(lineas, 'contadas', '').map((l) => l.articuloId)).toEqual(['b']);
    expect(filtrarLineas(lineas, 'todas', '').map((l) => l.articuloId)).toEqual(['c', 'd', 'b']);
  });
  it('busca por nombre sin acentos, por código o por lote', () => {
    expect(filtrarLineas(lineas, 'todas', 'arbol').map((l) => l.articuloId)).toEqual(['c']);
    expect(filtrarLineas(lineas, 'todas', 's1').map((l) => l.articuloId)).toEqual(['b']);
  });
});

describe('errorDeLaCantidad', () => {
  it('no rechaza una cantidad válida aunque parezca un código', () => {
    expect(errorDeLaCantidad('12')).toBe('');
    expect(errorDeLaCantidad('10000000')).toBe('');
  });

  it('acepta cero y decimales', () => {
    expect(errorDeLaCantidad('0')).toBe('');
    expect(errorDeLaCantidad('12.5')).toBe('');
    expect(errorDeLaCantidad(3)).toBe('');
  });
  it('entiende la coma de miles y no adivina una coma mal puesta', () => {
    expect(errorDeLaCantidad('1,000')).toBe('');
    expect(errorDeLaCantidad('1,5')).not.toBe('');
    expect(errorDeLaCantidad('2.5')).toBe('');
    expect(errorDeLaCantidad('2.12345')).toContain('4 decimales');
    expect(advertenciaDeLaCantidad('2.5', '2.5')).toContain('se parece a un código');
  });
  it('dice cómo corregir lo vacío, negativo o con demasiados decimales', () => {
    expect(errorDeLaCantidad('')).toContain('escriba 0');
    expect(errorDeLaCantidad('-1')).toContain('sin signo');
    expect(errorDeLaCantidad('1.23456')).toContain('4 decimales');
    expect(errorDeLaCantidad('abc')).toContain('números');
  });
});

describe('advertenciaDeLaCantidad', () => {
  it('avisa, sin bloquear, si es igual al código leído o un entero de 8 dígitos o más', () => {
    expect(advertenciaDeLaCantidad('12', '12')).toContain('Anotar otra vez');
    expect(advertenciaDeLaCantidad('7501055301234')).toContain('se parece a un código');
    expect(advertenciaDeLaCantidad('10000000')).not.toBe('');
  });
  it('no avisa con otras cantidades ni si no se leyó nada', () => {
    expect(advertenciaDeLaCantidad('12', 'A-01')).toBe('');
    expect(advertenciaDeLaCantidad('12', '')).toBe('');
    expect(advertenciaDeLaCantidad('12.5')).toBe('');
  });
});

describe('armarLectura', () => {
  it('con la línea elegida va por el id del artículo y su lote', () => {
    const datos = armarLectura({ linea: linea({ loteId: 'l1' }), codigo: 'ART-1' }, ' 4 ');
    expect(datos).toMatchObject({ articuloId: 'a1', codigo: null, loteId: 'l1', contado: '4' });
  });
  it('envía la cantidad sin las comas de miles', () => {
    expect(armarLectura({ linea: linea({}), codigo: 'A' }, '1,000').contado).toBe('1000');
    expect(armarLectura({ linea: linea({}), codigo: 'A' }, '2.5').contado).toBe('2.5');
  });
  it('sin línea (artículo fuera de la lista) va por el código leído', () => {
    const datos = armarLectura({ linea: null, codigo: ' 7501 ' }, '2');
    expect(datos).toMatchObject({ articuloId: null, codigo: '7501', loteId: null, contado: '2' });
  });
});

describe('conLineaContada', () => {
  it('reemplaza la línea repetida y toma el resumen nuevo', () => {
    const base = conteo([linea({ articuloId: 'a1' }), linea({ articuloId: 'a2' })]);
    const nuevo = { esperados: 3, contados: 2, pendientes: 1, conDiferencia: 0 };
    const resultado = conLineaContada(base, { linea: linea({ articuloId: 'a2', contado: '5' }), resumen: nuevo });
    expect(resultado.lineas).toHaveLength(2);
    expect(resultado.lineas[1]?.contado).toBe('5');
    expect(resultado.resumen).toBe(nuevo);
  });
  it('agrega la línea de un artículo que no estaba en la lista', () => {
    const resultado = conLineaContada(conteo([linea({})]), { linea: linea({ articuloId: 'x' }), resumen });
    expect(resultado.lineas).toHaveLength(2);
  });
});

describe('avance y diferencias', () => {
  it('cuenta el avance', () => {
    expect(textoDeAvance({ resumen })).toBe('1 de 3 contadas');
    expect(porcentajeContado(resumen)).toBe(33);
    expect(porcentajeContado({ ...resumen, esperados: 0 })).toBe(0);
  });
  it('resume faltantes, sobrantes e iguales de lo contado', () => {
    const lineas = [
      linea({ diferencia: '-2.0000' }),
      linea({ diferencia: '1.5000' }),
      linea({ diferencia: '0.0000' }),
      linea({ diferencia: null }),
    ];
    expect(resumenDeDiferencias(lineas)).toEqual({ faltantes: 1, sobrantes: 1, iguales: 1 });
  });
});

describe('lineasDeLaEntrada', () => {
  const lineas = [
    linea({ articuloId: 'a', articuloNombre: 'Sal mineral', articuloCodigo: 'S1' }),
    linea({ articuloId: 'b', articuloNombre: 'Sal gruesa', articuloCodigo: 'S2' }),
  ];
  it('el código exacto gana', () => {
    expect(lineasDeLaEntrada(lineas, 's1').map((l) => l.articuloId)).toEqual(['a']);
  });
  it('una sola coincidencia por nombre se toma; varias no se adivinan', () => {
    expect(lineasDeLaEntrada(lineas, 'mineral').map((l) => l.articuloId)).toEqual(['a']);
    expect(lineasDeLaEntrada(lineas, 'sal')).toEqual([]);
  });
});
