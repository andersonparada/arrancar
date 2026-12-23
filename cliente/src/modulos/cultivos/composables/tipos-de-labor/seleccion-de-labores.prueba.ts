import { describe, expect, it } from 'vitest';
import type { LaborSugerida, ListaDeLabores } from '../../servicios/tipos-de-labor.api';
import {
  detalleDeLaborNueva,
  impedimentoDe,
  mensajeDeAgregadas,
  repartirLabores,
  seleccionDe,
  solicitudDe,
  textoDelBoton,
} from './seleccion-de-labores';

const labor = (nombre: string, extra: Partial<LaborSugerida> = {}): LaborSugerida => ({
  nombre,
  rubro: 'Cosecha',
  rubroId: 'r1',
  tipoDeLaborId: null,
  aplicaInsumos: false,
  esCosecha: false,
  unidadSugerida: null,
  marcada: true,
  estado: 'nueva',
  ...extra,
});

const lista: ListaDeLabores = {
  clave: 'papaya',
  nombre: 'Papaya',
  labores: [
    labor('Sexado'),
    labor('Empaque', { marcada: false }),
    labor('Ahoyado', { rubroId: null, marcada: false }),
    labor('Corte', { estado: 'ofrecer_unidad', unidadSugerida: 'caja', marcada: false }),
    labor('Limpia', { estado: 'ya_existe', marcada: false }),
  ],
};
const nombres = (labores: LaborSugerida[]) => labores.map(({ nombre }) => nombre);

describe('selección de labores sugeridas', () => {
  it('abre con lo que viene marcado y manda solo eso', () => {
    expect(solicitudDe(seleccionDe(lista), true)).toEqual({ lista: 'papaya', labores: ['Sexado'], unidades: [] });
  });

  it('no manda una labor sin rubro ni una unidad sin permiso de editar', () => {
    const todas = { ...seleccionDe(lista), marcadas: ['Ahoyado', 'Corte', 'Empaque'] };

    expect(solicitudDe(todas, true)).toMatchObject({ labores: ['Empaque'], unidades: ['Corte'] });
    expect(solicitudDe(todas, false)).toMatchObject({ labores: ['Empaque'], unidades: [] });
  });

  it('reparte lo nuevo, lo que puede recibir unidad y lo que ya está', () => {
    const conPermiso = repartirLabores(lista, true);

    expect(nombres(conPermiso.sinUnidad)).toEqual(['Corte']);
    expect(nombres(conPermiso.yaEstan)).toEqual(['Limpia']);
    expect(nombres(repartirLabores(lista, false).yaEstan)).toEqual(['Corte', 'Limpia']);
  });

  it('dice el rubro, la unidad y el rubro que falta', () => {
    const empaque = labor('Empaque', { unidadSugerida: 'caja', aplicaInsumos: true });

    expect(detalleDeLaborNueva(empaque)).toBe('Cosecha · unidad: caja · aplica insumos');
    expect(impedimentoDe(empaque)).toBeUndefined();
    expect(impedimentoDe(labor('Ahoyado', { rubroId: null }))).toContain('Falta el rubro «Cosecha»');
  });

  it('el botón y el aviso dicen cuántas', () => {
    const solicitud = (labores: string[], unidades: string[]) => ({ lista: 'papaya', labores, unidades });

    expect(textoDelBoton(solicitud(['a', 'b'], ['c']))).toBe('Agregar 2 labores y poner 1 unidad');
    expect(textoDelBoton(solicitud([], ['c', 'd']))).toBe('Poner 2 unidades');
    expect(textoDelBoton(solicitud([], []))).toBe('Agregar');
    expect(mensajeDeAgregadas({ creadas: ['a'], conUnidad: [] })).toBe('Se agregó 1 labor.');
    expect(mensajeDeAgregadas({ creadas: [], conUnidad: [] })).toBe('No había nada por agregar: ya estaba todo.');
  });
});
