import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { Conteo, type DatosDeConteo } from './conteo.js';
import {
  claseDeDiferencia,
  conLaFotoDelSistema,
  diferenciaDe,
  type FilaDeCabezas,
  type LineaDeConteo,
} from './diferencias-de-conteo.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { ConteoCerrado, ConteoInvalido, ConteoSinCerrar } from './errores-de-conteos.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import { exigirLineasValidas } from './reglas-del-conteo.js';

const empresa = Identificador.desde<'Empresa'>(operadorDePrueba().empresaId);

const datos = (cambios: Partial<DatosDeConteo> = {}): DatosDeConteo => ({
  localidadId: 'finca',
  fecha: '2026-12-10',
  alcance: 'finca',
  responsable: ' Don Pedro ',
  jornadaId: null,
  observaciones: null,
  ...cambios,
});

const linea = (cambios: Partial<LineaDeConteo> = {}): LineaDeConteo => ({
  parcelaId: null,
  especie: 'bovino',
  loteId: null,
  categoria: 'vaca',
  propiedad: 'propio',
  cabezasContadas: 10,
  cabezasEnSistema: null,
  ...cambios,
});

describe('Conteo', () => {
  it('se abre sin espacios sobrantes y abierto', () => {
    const { responsable, estado, cerradoEn } = Conteo.abrir(empresa, datos()).instantanea();
    expect({ responsable, estado, cerradoEn }).toEqual({
      responsable: 'Don Pedro',
      estado: 'abierto',
      cerradoEn: null,
    });
  });

  it('exige responsable de 1 a 120 caracteres y observaciones de hasta 500', () => {
    expect(() => Conteo.abrir(empresa, datos({ responsable: '  ' }))).toThrow(ConteoInvalido);
    expect(() => Conteo.abrir(empresa, datos({ responsable: 'x'.repeat(121) }))).toThrow(ConteoInvalido);
    expect(() => Conteo.abrir(empresa, datos({ observaciones: 'x'.repeat(501) }))).toThrow(ConteoInvalido);
  });

  it('se cierra una vez y cerrado ya no se cambia', () => {
    const conteo = Conteo.abrir(empresa, datos());
    conteo.cerrar(new Date());
    expect(conteo.instantanea().estado).toBe('cerrado');
    expect(() => conteo.cerrar(new Date())).toThrow(ConteoCerrado);
    expect(() => conteo.exigirAbierto()).toThrow(ConteoCerrado);
    expect(() => conteo.exigirCerrado()).not.toThrow();
  });

  it('abierto no sirve para confirmar faltantes', () => {
    expect(() => Conteo.abrir(empresa, datos()).exigirCerrado()).toThrow(ConteoSinCerrar);
  });

  it('se anula abierto o cerrado, con motivo de 5 a 300 caracteres, y una sola vez', () => {
    const conteo = Conteo.abrir(empresa, datos());
    conteo.cerrar(new Date());
    expect(() => conteo.anular({ por: 'u', en: new Date(), motivo: 'no' })).toThrow(MotivoMuyCorto);

    conteo.anular({ por: 'u', en: new Date(), motivo: ' Conteo equivocado ' });

    expect(conteo.instantanea()).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Conteo equivocado' });
    expect(() => conteo.anular({ por: 'u', en: new Date(), motivo: 'Otra vez' })).toThrow(CambioSinEfecto);
    expect(() => conteo.exigirAbierto()).toThrow(ConteoCerrado);
  });
});

describe('las líneas de un conteo', () => {
  it('acepta cortes distintos y cabezas desde cero', () => {
    expect(() =>
      exigirLineasValidas([linea(), linea({ categoria: 'toro', cabezasContadas: 0 })], 'finca'),
    ).not.toThrow();
  });

  it.each([
    ['una categoría que no es de la especie', [linea({ categoria: 'cerda' })]],
    ['una especie que no existe', [linea({ especie: 'dragon' as never })]],
    ['una propiedad que no existe', [linea({ propiedad: 'robada' as never })]],
    ['cabezas negativas', [linea({ cabezasContadas: -1 })]],
    ['cabezas con decimales', [linea({ cabezasContadas: 2.5 })]],
    ['un corte repetido', [linea(), linea({ cabezasContadas: 4 })]],
    ['un potrero en un conteo por finca', [linea({ parcelaId: 'p1' })]],
  ])('rechaza %s', (_caso, lineas) => {
    expect(() => exigirLineasValidas(lineas, 'finca')).toThrow(ConteoInvalido);
  });

  it('el mismo corte en potreros distintos no es repetido', () => {
    expect(() =>
      exigirLineasValidas([linea({ parcelaId: 'p1' }), linea({ parcelaId: 'p2' })], 'potrero'),
    ).not.toThrow();
  });

  it('por potrero, «Sin potrero» es un corte más junto a los potreros', () => {
    expect(() => exigirLineasValidas([linea({ parcelaId: 'p1' }), linea()], 'potrero')).not.toThrow();
    expect(() => exigirLineasValidas([linea(), linea()], 'potrero')).toThrow(ConteoInvalido);
  });
});

describe('las diferencias contra el sistema', () => {
  const fila = (cambios: Partial<FilaDeCabezas>): FilaDeCabezas => ({
    especie: 'bovino',
    categoria: 'vaca',
    propiedad: 'propio',
    parcelaId: null,
    loteId: null,
    cabezas: 1,
    ...cambios,
  });

  it('contadas menos sistema: negativa es faltante y positiva, sobrante', () => {
    expect([diferenciaDe(8, 10), diferenciaDe(10, 10), diferenciaDe(12, 10)]).toEqual([-2, 0, 2]);
    expect([-2, 0, 2].map(claseDeDiferencia)).toEqual(['faltante', 'cuadra', 'sobrante']);
  });

  it('una línea de finca suma todos los potreros del mismo corte y no los de otra propiedad', () => {
    const hato = [
      fila({ cabezas: 6 }),
      fila({ parcelaId: 'p1', cabezas: 4 }),
      fila({ propiedad: 'de_tercero', cabezas: 9 }),
    ];

    const [foto] = conLaFotoDelSistema([linea()], hato, 'finca');

    expect(foto?.cabezasEnSistema).toBe(10);
  });

  it('una línea de potrero solo cuenta ese potrero, y un corte sin animales da cero', () => {
    const hato = [fila({ parcelaId: 'p1', cabezas: 4 }), fila({ parcelaId: 'p2', cabezas: 5 })];

    const fotos = conLaFotoDelSistema([linea({ parcelaId: 'p1' }), linea({ parcelaId: 'p3' })], hato, 'potrero');

    expect(fotos.map((f) => f.cabezasEnSistema)).toEqual([4, 0]);
  });

  it('en un conteo por finca, los cortes del hato que nadie contó entran con cero contadas', () => {
    const hato = [
      fila({ cabezas: 3, categoria: 'toro' }),
      fila({ parcelaId: 'p1', cabezas: 2, categoria: 'toro' }),
      fila({ cabezas: 6 }),
    ];

    const fotos = conLaFotoDelSistema([linea({ cabezasContadas: 6 })], hato, 'finca');

    expect(fotos).toHaveLength(2);
    expect(fotos[1]).toMatchObject({ categoria: 'toro', parcelaId: null, cabezasContadas: 0, cabezasEnSistema: 5 });
    const total = fotos.reduce((suma, f) => suma + (f.cabezasEnSistema ?? 0), 0);
    expect(total).toBe(11);
  });

  it('por potrero, agrega con cero los cortes de los potreros contados y «Sin potrero», no los demás', () => {
    const hato = [
      fila({ parcelaId: 'p1', cabezas: 4, categoria: 'toro' }),
      fila({ parcelaId: 'p2', cabezas: 5, categoria: 'toro' }),
      fila({ parcelaId: null, cabezas: 7, categoria: 'toro' }),
      fila({ parcelaId: 'p1', cabezas: 2 }),
    ];

    const fotos = conLaFotoDelSistema([linea({ parcelaId: 'p1', cabezasContadas: 1 })], hato, 'potrero');

    expect(fotos.map((f) => [f.parcelaId, f.categoria, f.cabezasContadas, f.cabezasEnSistema])).toEqual([
      ['p1', 'vaca', 1, 2],
      ['p1', 'toro', 0, 4],
      [null, 'toro', 0, 7],
    ]);
  });

  it('por potrero, la línea sin potrero solo se compara con el ganado sin potrero', () => {
    const hato = [fila({ parcelaId: 'p1', cabezas: 4 }), fila({ cabezas: 7 })];

    const fotos = conLaFotoDelSistema([linea({ cabezasContadas: 7 })], hato, 'potrero');

    expect(fotos.map((f) => [f.parcelaId, f.cabezasEnSistema])).toEqual([[null, 7]]);
  });
});
