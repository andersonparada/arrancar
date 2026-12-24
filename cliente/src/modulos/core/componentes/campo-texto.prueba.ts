import { describe, expect, it } from 'vitest';

/**
 * Guardia del 2F1: Vue convierte a número lo que se escribe en un `<input type="number">` con `v-model`, aunque el
 * formulario declare texto, y ni vue-tsc ni las pruebas que pasan texto lo ven. `CampoTexto` enlaza a mano y entrega
 * texto; quien declara número usa `CampoNumero`, y vue-tsc revisa que cada campo vaya con el suyo. Aquí se cierran
 * las salidas por las que ese arreglo se podría saltar.
 */
const fuentes = import.meta.glob<string>('/src/**/*.vue', { query: '?raw', import: 'default', eager: true });

/** Las etiquetas de apertura con ese nombre, con sus atributos (que pueden llevar `>` entre comillas). */
const etiquetas = (fuente: string, nombre: string): string[] =>
  fuente.match(new RegExp(`<(?:${nombre})\\b(?:[^>"]|"[^"]*")*>`, 'g')) ?? [];

const faltas = (nombre: string, falta: (atributos: string) => boolean): string[] =>
  Object.entries(fuentes).flatMap(([archivo, fuente]) =>
    etiquetas(fuente, nombre)
      .filter(falta)
      .map((etiqueta) => `${archivo}: ${etiqueta.replace(/\s+/g, ' ')}`),
  );

const conVModel = (atributos: string): boolean => /\sv-model/.test(atributos);
const deNumero = (atributos: string): boolean => /\s(type="number"|:type=|v-bind:type=)/.test(atributos);

describe('los campos de número no le cambian el tipo al formulario', () => {
  it('ningún <input> de número (o de tipo variable) usa v-model: Vue lo convertiría', () => {
    expect(Object.keys(fuentes).length).toBeGreaterThan(500);
    expect(faltas('input', (atributos) => conVModel(atributos) && deNumero(atributos))).toEqual([]);
  });

  it('CampoTexto no lleva el modificador .number ni es el campo de un valor numérico', () => {
    expect(faltas('CampoTexto', (atributos) => /v-model\.number/.test(atributos))).toEqual([]);
  });

  it('ningún campo de número esconde el tipo de su valor con «as»: vue-tsc dejaría de revisarlo', () => {
    const conConversion = (atributos: string): boolean => /(v-model|:model-value)="[^"]*\sas\s/.test(atributos);
    const esDeNumero = (atributos: string): boolean => /\s:?tipo="/.test(atributos);
    const enTexto = faltas('CampoTexto', (atributos) => esDeNumero(atributos) && conConversion(atributos));
    // La única excepción: la configuración guarda `unknown` y el control elige el campo según el tipo de la variable.
    const enNumero = faltas('CampoNumero', conConversion).filter((falta) => !falta.includes('ControlDeNivel.vue'));
    expect([...enTexto, ...enNumero]).toEqual([]);
  });
});
