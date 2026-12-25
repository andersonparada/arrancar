import { describe, expect, it } from 'vitest';
import { avisoDeCombinacion } from './combinacion-del-dia';
import type { DiaEnEdicion, PersonaDelDiaEnEdicion } from './edicion-del-dia';
import type { Formas } from './reglas-del-dia';

const persona = {
  ref: 'p1',
  nombre: 'Persona de prueba',
  situacion: 'presente',
  medioDia: false,
  unasHoras: '',
  horasDeJornada: 8,
  conSueldo: false,
} as unknown as PersonaDelDiaEnEdicion;

const dia = {
  personas: [persona],
  tarjetas: [{ formaDeLaborId: 'deshije', renglones: [{ ref: 'p1', horas: '' }] }],
} as unknown as DiaEnEdicion;

const formas = new Map([['deshije', { forma: 'dia', seSumaAlDia: false }]]) as unknown as Formas;

describe('el aviso de que el día quizá no se pueda guardar', () => {
  it('con «Vino unas horas» y la cifra escrita, una labor por día no avisa', () => {
    expect(avisoDeCombinacion(dia, { ...persona, unasHoras: '3' }, formas)).toBeNull();
  });

  it('recién elegido «Vino unas horas», sin la cifra, no dice que las horas ya llenan su día', () => {
    expect(avisoDeCombinacion(dia, persona, formas)).toBeNull();
  });
});
