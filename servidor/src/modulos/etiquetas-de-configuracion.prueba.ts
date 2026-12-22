import { describe, expect, it } from 'vitest';
import { controlDeLaVariable } from './core/configuracion/aplicacion/control-de-la-variable.js';
import { definicionesModulos } from './indice.js';

const variables = definicionesModulos.flatMap((modulo) => modulo.configuracion ?? []);
const deOpciones = variables.flatMap((variable) => {
  const control = controlDeLaVariable(variable);
  return 'opciones' in control ? [{ variable, control }] : [];
});

describe('opciones de las variables de configuración', () => {
  it('cada opción de cada esquema tiene su nombre en pantalla y no sobra ninguno', () => {
    const distintas = deOpciones
      .filter(({ variable, control }) => {
        const delEsquema = control.opciones.map((o) => String(o.valor)).sort();
        return String(Object.keys(variable.etiquetas ?? {}).sort()) !== String(delEsquema);
      })
      .map(({ variable }) => variable.clave);

    expect(deOpciones.length).toBeGreaterThan(70);
    expect(distintas).toEqual([]);
  });

  it('ninguna variable queda sin control: solo los objetos y las listas libres son «otro»', () => {
    const otros = variables.filter((variable) => controlDeLaVariable(variable).tipo === 'otro');
    const conObjeto = otros.filter((variable) => typeof variable.predeterminado !== 'object');

    expect(conObjeto.map((v) => v.clave)).toEqual([]);
  });
});
