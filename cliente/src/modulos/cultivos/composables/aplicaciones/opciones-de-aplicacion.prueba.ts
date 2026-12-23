import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ExistenciaParaAplicar } from '../../servicios/referencias-de-aplicacion.api';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import {
  opcionesDeBodegas,
  opcionesDeInsumos,
  opcionesDeTiposQueAplican,
  rubroDelTipoElegido,
} from './opciones-de-aplicacion';

const existencia = (articuloId: string, nombre: string, cantidad: string): ExistenciaParaAplicar => ({
  bodegaId: 'b',
  articuloId,
  articuloCodigo: articuloId,
  articuloNombre: nombre,
  loteId: null,
  loteCodigo: null,
  cantidad,
  unidadBaseNombre: 'litro',
});
const conLote = (base: ExistenciaParaAplicar, lote: string): ExistenciaParaAplicar => ({
  ...base,
  loteId: lote,
  loteCodigo: lote,
});

const tipo = (id: string, nombre: string, extra: Partial<TipoDeLabor> = {}): TipoDeLabor => ({
  id,
  nombre,
  rubroId: `r-${id}`,
  aplicaInsumos: true,
  esCosecha: false,
  esTransformacion: false,
  unidadSugerida: null,
  activo: true,
  rubroNombre: 'Agroquímicos',
  ...extra,
});

describe('bodegas', () => {
  it('van por nombre y sin las inactivas', () => {
    const opciones = opcionesDeBodegas(
      [
        { id: '1', codigo: 'B2', nombre: 'Zeta', activo: true },
        { id: '2', codigo: 'B1', nombre: 'Alfa', activo: true },
        { id: '3', codigo: 'B3', nombre: 'Vieja', activo: false },
      ],
      [],
    );
    expect(opciones.map(({ texto }) => texto)).toEqual(['Elija la bodega', 'Alfa', 'Zeta']);
  });

  it('sin el catálogo se ofrecen las que usó hace poco', () => {
    const opciones = opcionesDeBodegas([], [{ id: '9', nombre: 'La de siempre' }]);
    expect(opciones.map(({ valor }) => valor)).toEqual([null, '9']);
  });
});

describe('insumos de la bodega', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('van por nombre, con lo que hay, y sin lo que no tiene cantidad', () => {
    const opciones = opcionesDeInsumos(
      [existencia('b', 'Urea', '5'), existencia('a', 'Abono', '2'), existencia('c', 'Nada', '0')],
      [],
    );
    expect(opciones.map(({ texto }) => texto.split(' (')[0])).toEqual(['Elija el insumo', 'Abono', 'Urea']);
  });

  it('no repite lo que ya está en otro renglón y distingue los lotes', () => {
    const lista = [conLote(existencia('a', 'Abono', '2'), 'L1'), conLote(existencia('a', 'Abono', '3'), 'L2')];
    const opciones = opcionesDeInsumos(lista, ['a|L1']);
    expect(opciones.map(({ valor }) => valor)).toEqual([null, 'a|L2']);
    expect(opciones[1]?.texto).toContain('lote L2');
  });
});

describe('qué se aplica', () => {
  it('ofrece solo los tipos activos que aplican insumos, con su rubro', () => {
    const opciones = opcionesDeTiposQueAplican([
      tipo('1', 'Fumigación'),
      tipo('2', 'Riego', { aplicaInsumos: false }),
      tipo('3', 'Abonado', { activo: false }),
    ]);
    expect(opciones.map(({ texto }) => texto)).toEqual(['Elija qué se aplica', 'Fumigación (Agroquímicos)']);
  });

  it('el rubro es el del tipo elegido', () => {
    expect(rubroDelTipoElegido([tipo('1', 'Fumigación')], '1')).toBe('r-1');
    expect(rubroDelTipoElegido([tipo('1', 'Fumigación')], null)).toBeNull();
  });
});
