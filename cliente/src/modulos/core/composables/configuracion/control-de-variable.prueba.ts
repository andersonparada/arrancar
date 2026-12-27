import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import type { ControlDeVariable, VariableConfiguracion } from '../../servicios/configuracion.api';
import {
  alternarOpcion,
  hayAlgoQueGuardar,
  heredadoDe,
  notaDelNivel,
  opcionesPorNombre,
  pistasDelCampo,
  textoDelValor,
} from './control-de-variable';
import { valorParaGuardar } from './valores-de-configuracion';

const opciones = [
  { valor: 100, etiqueta: '100 días' },
  { valor: 30, etiqueta: '30 días' },
  { valor: 'reales', etiqueta: 'Los días reales' },
];

const variable = (control: ControlDeVariable, valores: VariableConfiguracion['valores'] = {}) =>
  ({
    clave: 'x.y.z',
    descripcion: '',
    niveles: ['cuenta', 'empresa'],
    predeterminado: 'base',
    control,
    valores,
    efectivo: 'base',
    origen: 'predeterminado',
    auditada: false,
  }) satisfies VariableConfiguracion;

describe('control de una variable de configuración', () => {
  it('ordena las opciones por nombre, con los números en orden natural', () => {
    expect(opcionesPorNombre(opciones).map((o) => o.valor)).toEqual([30, 100, 'reales']);
  });

  it('la empresa hereda de la cuenta y luego del servidor; la cuenta, solo del servidor', () => {
    const conValores = variable({ tipo: 'texto' }, { cuenta: 'c', instalacion: 's', empresa: 'e' });
    expect(heredadoDe(conValores, 'empresa')).toBe('c');
    expect(heredadoDe(conValores, 'cuenta')).toBe('s');
    expect(heredadoDe(variable({ tipo: 'texto' }, { instalacion: false }), 'empresa')).toBe(false);
    expect(heredadoDe(variable({ tipo: 'texto' }), 'empresa')).toBe('base');
  });

  it('lee sí o no, el nombre de la opción y las marcadas', () => {
    expect(textoDelValor(variable({ tipo: 'si_no' }), false)).toBe('No');
    expect(textoDelValor(variable({ tipo: 'opcion', opciones }), 'reales')).toBe('Los días reales');
    expect(textoDelValor(variable({ tipo: 'opciones', opciones }), [30, 100])).toBe('30 días, 100 días');
    expect(textoDelValor(variable({ tipo: 'opciones', opciones }), [])).toBe('Ninguna');
  });

  it('una fecha se lee con el formato de la empresa', () => {
    setActivePinia(createPinia());
    expect(textoDelValor(variable({ tipo: 'fecha' }), '2027-01-04')).toBe('04/01/2027');
  });

  it('un valor vacío se lee «Sin definir» y un objeto usa el formato del módulo', () => {
    expect(textoDelValor(variable({ tipo: 'numero' }), null)).toBe('Sin definir');
    expect(textoDelValor(variable({ tipo: 'texto' }), '')).toBe('Sin definir');
    expect(textoDelValor(variable({ tipo: 'otro' }), { a: 1 }, () => 'leído')).toBe('leído');
  });

  it('no guarda lo heredado ni un número vacío', () => {
    expect(hayAlgoQueGuardar(variable({ tipo: 'si_no' }), null)).toBe(false);
    expect(hayAlgoQueGuardar(variable({ tipo: 'si_no' }), false)).toBe(true);
    expect(hayAlgoQueGuardar(variable({ tipo: 'numero' }), '')).toBe(false);
    expect(hayAlgoQueGuardar(variable({ tipo: 'numero' }), 0)).toBe(true);
    expect(hayAlgoQueGuardar(variable({ tipo: 'texto' }), '')).toBe(true);
    expect(hayAlgoQueGuardar(variable({ tipo: 'fecha' }), '')).toBe(false);
  });

  it('un número o una fecha borrados a mano se guardan si la variable admite quedar en blanco', () => {
    const conBlanco = (tipo: 'numero' | 'fecha') => ({ ...variable({ tipo }), admiteBlanco: true });
    expect(hayAlgoQueGuardar(conBlanco('numero'), '')).toBe(true);
    expect(hayAlgoQueGuardar(conBlanco('fecha'), '')).toBe(true);
    expect(hayAlgoQueGuardar(conBlanco('numero'), null)).toBe(false);
    expect(valorParaGuardar(conBlanco('numero'), '')).toBeNull();
    expect(valorParaGuardar(conBlanco('numero'), '0')).toBe(0);
  });

  it('marca y desmarca conservando el orden del servidor', () => {
    expect(alternarOpcion(opciones, [30], { valor: 100, marcada: true })).toEqual([100, 30]);
    expect(alternarOpcion(opciones, [100, 30], { valor: 100, marcada: false })).toEqual([30]);
    expect(alternarOpcion(opciones, null, { valor: 'reales', marcada: true })).toEqual(['reales']);
  });
});

describe('lo que dice el campo de un nivel sin valor escrito', () => {
  const textoHeredado = 'Heredado: 15';
  const vacio = { valor: null, textoHeredado };

  it('sin nada guardado ofrece lo heredado como relleno, y en la fecha como ayuda', () => {
    expect(pistasDelCampo(variable({ tipo: 'numero' }), 'empresa', vacio)).toEqual({ placeholder: textoHeredado });
    expect(pistasDelCampo(variable({ tipo: 'fecha' }), 'empresa', vacio)).toEqual({ ayuda: textoHeredado });
    expect(notaDelNivel(variable({ tipo: 'si_no' }), 'empresa', vacio)).toBe(textoHeredado);
  });

  it('guardado en blanco lo dice en la ayuda y no muestra lo heredado', () => {
    for (const tipo of ['numero', 'fecha', 'texto'] as const) {
      const enBlanco = variable({ tipo }, { empresa: null });
      expect(pistasDelCampo(enBlanco, 'empresa', vacio)).toEqual({ ayuda: 'Guardado en blanco.' });
    }
  });

  it('con algo escrito ya no dice que está en blanco', () => {
    const enBlanco = variable({ tipo: 'numero' }, { empresa: null });
    expect(pistasDelCampo(enBlanco, 'empresa', { valor: 5, textoHeredado })).toEqual({ ayuda: undefined });
    expect(notaDelNivel(enBlanco, 'empresa', { valor: 5, textoHeredado })).toBeUndefined();
  });
});
