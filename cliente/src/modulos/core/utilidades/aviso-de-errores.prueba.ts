import { describe, expect, it } from 'vitest';
import { avisoDeErrores } from './aviso-de-errores';

const aviso = (mensajes: string[], vistos: string[], avisados: string[] = []) =>
  avisoDeErrores({ mensajes, seVe: (mensaje) => vistos.includes(mensaje), avisados });

describe('el aviso de los errores de un formulario', () => {
  it('con todo a la vista pide revisar lo marcado', () => {
    expect(aviso(['Falta la fecha.'], ['Falta la fecha.'])).toBe('Revise los campos marcados.');
  });

  it('no repite un aviso que ya está abierto', () => {
    expect(aviso(['Falta la fecha.'], ['Falta la fecha.'], ['Revise los campos marcados.'])).toBeNull();
    expect(aviso(['La serie ya existe.'], [], ['La serie ya existe.'])).toBeNull();
  });

  it('dice lo que no se ve, aunque ya haya otro aviso', () => {
    expect(aviso(['Falta la bodega.'], [], ['Revise los campos marcados.'])).toBe('Falta la bodega.');
    expect(aviso(['Falta la bodega.', 'Falta la fecha.'], ['Falta la fecha.'])).toBe(
      'Revise los campos marcados. Falta la bodega.',
    );
  });

  it('resume cuando son muchos y calla si no hay ninguno', () => {
    expect(aviso(['A.', 'B.', 'C.', 'D.'], [])).toBe('A. B. Y 2 más.');
    expect(aviso([], [])).toBeNull();
  });
});
