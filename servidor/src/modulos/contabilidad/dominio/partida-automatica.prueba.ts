import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { consolidarLineas, partidaAutomatica, type LineaSinNumerar } from './partida-automatica.js';

const linea = (cambios: Partial<LineaSinNumerar>): LineaSinNumerar => ({
  cuentaId: 'cuenta-1',
  debe: 0,
  haber: 0,
  descripcion: null,
  terceroId: null,
  localidadId: null,
  departamentoId: null,
  cuentaBancariaId: null,
  activoId: null,
  documentoId: null,
  rol: null,
  llave: null,
  ...cambios,
});

describe('consolidar las líneas de una partida automática', () => {
  it('dos conceptos de la misma cuenta quedan en dos líneas y el total no cambia (CT-ORI-m)', () => {
    const lineas = consolidarLineas([
      linea({ debe: 30_000, rol: 'gasto_por_concepto', llave: 'uno' }),
      linea({ debe: 20_000, rol: 'gasto_por_concepto', llave: 'dos' }),
    ]);

    expect(lineas.map(({ debe, llave }) => [debe, llave])).toEqual([
      [30_000, 'uno'],
      [20_000, 'dos'],
    ]);
  });

  it('junta las que son de la misma cuenta, tercero y lado, y descarta las de monto cero', () => {
    const lineas = consolidarLineas([
      linea({ debe: 100 }),
      linea({ debe: 50 }),
      linea({ debe: 0, haber: 0 }),
      linea({ cuentaId: 'cuenta-2', haber: 150 }),
    ]);

    expect(lineas.map(({ numero, cuentaId, debe, haber }) => [numero, cuentaId, debe, haber])).toEqual([
      [1, 'cuenta-1', 150, 0],
      [2, 'cuenta-2', 0, 150],
    ]);
  });

  it('no mezcla terceros distintos ni el Debe con el Haber de la misma cuenta', () => {
    const lineas = consolidarLineas([
      linea({ debe: 10, terceroId: 'a' }),
      linea({ debe: 10, terceroId: 'b' }),
      linea({ haber: 10, terceroId: 'a' }),
    ]);

    expect(lineas).toHaveLength(3);
  });

  it('no junta dos centros de costo: Q600 de la localidad 1 y Q400 de la 2 siguen en dos líneas', () => {
    const lineas = consolidarLineas([
      linea({ debe: 60_000, localidadId: 'localidad-1' }),
      linea({ debe: 40_000, localidadId: 'localidad-2' }),
      linea({ cuentaId: 'cuenta-2', haber: 100_000 }),
    ]);

    expect(lineas.map(({ localidadId, debe, haber }) => [localidadId, debe, haber])).toEqual([
      ['localidad-1', 60_000, 0],
      ['localidad-2', 40_000, 0],
      [null, 0, 100_000],
    ]);
  });

  it('tampoco junta dos departamentos, y sí las líneas del mismo centro de costo', () => {
    const lineas = consolidarLineas([
      linea({ debe: 60_000, localidadId: 'localidad-1', departamentoId: 'taller' }),
      linea({ debe: 40_000, localidadId: 'localidad-1', departamentoId: 'bodega' }),
      linea({ debe: 5_000, localidadId: 'localidad-1', departamentoId: 'taller' }),
    ]);

    expect(lineas.map(({ departamentoId, debe }) => [departamentoId, debe])).toEqual([
      ['taller', 65_000],
      ['bodega', 40_000],
    ]);
  });
});

describe('partida automática', () => {
  it('nace en borrador con el hecho, el origen, el total y el período de su fecha contable', () => {
    const partida = partidaAutomatica({
      empresaId: Identificador.nuevo().valor,
      hechoEventoId: 'evento-1',
      fecha: '2026-04-01',
      fechaDelHecho: '2026-03-10',
      glosa: 'Factura A-1',
      origen: { modulo: 'libro-de-compras.documentos', documentoId: 'doc-1' },
      lineas: [linea({ debe: 112_000 }), linea({ cuentaId: 'cuenta-2', haber: 112_000 })],
    });

    expect(partida.instantanea()).toMatchObject({
      tipo: 'automatica',
      estado: 'borrador',
      numero: null,
      ejercicio: 2026,
      mes: 4,
      total: 112_000,
      hechoEventoId: 'evento-1',
      origenModulo: 'libro-de-compras.documentos',
      reversaDeId: null,
    });
  });
});
