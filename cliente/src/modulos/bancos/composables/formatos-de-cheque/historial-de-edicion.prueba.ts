import { describe, expect, it } from 'vitest';
import {
  crearHistorial,
  deshacer,
  MAXIMO_DE_PASOS,
  puedeDeshacer,
  puedeRehacer,
  registrarCambio,
  rehacer,
  vaciarHistorial,
} from './historial-de-edicion';

describe('historial de edición', () => {
  it('empieza sin nada que deshacer ni rehacer', () => {
    const historial = crearHistorial(1);
    expect(puedeDeshacer(historial)).toBe(false);
    expect(puedeRehacer(historial)).toBe(false);
    expect(deshacer(historial)).toBe(historial);
    expect(rehacer(historial)).toBe(historial);
  });

  it('deshace y rehace', () => {
    let historial = registrarCambio(crearHistorial(1), 2, { instante: 0 });
    historial = registrarCambio(historial, 3, { instante: 10 });
    historial = deshacer(historial);
    expect(historial.presente).toBe(2);
    historial = deshacer(historial);
    expect(historial.presente).toBe(1);
    historial = rehacer(historial);
    expect(historial.presente).toBe(2);
    expect(puedeRehacer(historial)).toBe(true);
  });

  it('un cambio nuevo borra lo que se podía rehacer', () => {
    let historial = registrarCambio(crearHistorial(1), 2, { instante: 0 });
    historial = deshacer(historial);
    historial = registrarCambio(historial, 5, { instante: 10 });
    expect(puedeRehacer(historial)).toBe(false);
    expect(deshacer(historial).presente).toBe(1);
  });

  it('un cambio que deja el estado igual no es un paso', () => {
    const historial = crearHistorial(1);
    expect(registrarCambio(historial, 1, { instante: 0 })).toBe(historial);
  });

  it('junta pulsaciones seguidas sobre lo mismo (menos de 1 s entre una y otra)', () => {
    let historial = crearHistorial(0);
    historial = registrarCambio(historial, 1, { clave: 'beneficiario', instante: 1000 });
    historial = registrarCambio(historial, 2, { clave: 'beneficiario', instante: 1900 });
    historial = registrarCambio(historial, 3, { clave: 'beneficiario', instante: 2800 });
    expect(historial.pasado).toEqual([0]);
    expect(deshacer(historial).presente).toBe(0);
  });

  it('no junta si pasó 1 s o más', () => {
    let historial = registrarCambio(crearHistorial(0), 1, { clave: 'beneficiario', instante: 0 });
    historial = registrarCambio(historial, 2, { clave: 'beneficiario', instante: 1000 });
    expect(historial.pasado).toEqual([0, 1]);
  });

  it('no junta campos distintos ni cambios sin clave', () => {
    let historial = registrarCambio(crearHistorial(0), 1, { clave: 'beneficiario', instante: 0 });
    historial = registrarCambio(historial, 2, { clave: 'montoEnNumeros', instante: 100 });
    historial = registrarCambio(historial, 3, { instante: 200 });
    historial = registrarCambio(historial, 4, { instante: 300 });
    expect(historial.pasado).toEqual([0, 1, 2, 3]);
  });

  it('tras deshacer, la siguiente pulsación no se junta con la anterior', () => {
    let historial = registrarCambio(crearHistorial(0), 1, { clave: 'a', instante: 0 });
    historial = deshacer(historial);
    historial = registrarCambio(historial, 7, { clave: 'a', instante: 50 });
    expect(historial.pasado).toEqual([0]);
    expect(historial.presente).toBe(7);
  });

  it('guarda hasta 50 pasos', () => {
    let historial = crearHistorial(0);
    for (let i = 1; i <= 80; i++) historial = registrarCambio(historial, i, { instante: i });
    expect(historial.pasado).toHaveLength(MAXIMO_DE_PASOS);
    expect(historial.pasado[0]).toBe(30);
  });

  it('al vaciar queda el estado actual como punto de partida', () => {
    const historial = vaciarHistorial(registrarCambio(crearHistorial(1), 2, { instante: 0 }));
    expect(historial.presente).toBe(2);
    expect(puedeDeshacer(historial)).toBe(false);
  });
});
