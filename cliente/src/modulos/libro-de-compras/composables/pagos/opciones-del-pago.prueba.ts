import { describe, expect, it } from 'vitest';
import { opcionesDeForma, type ContextoDeLasFormas } from './opciones-del-pago';

const contexto: ContextoDeLasFormas = { tipoDePersona: 'individual', conContabilidad: true, alCerrarElAnio: 'impide' };
const valores = (cambios: Partial<ContextoDeLasFormas> = {}) =>
  opcionesDeForma({ ...contexto, ...cambios }).map(({ valor }) => valor);

describe('¿Con qué se pagó?', () => {
  it('al pagar ofrece «No sé todavía»; al devolver no; al aclarar ofrece al contador', () => {
    expect(valores()).toEqual(['efectivo', 'banco', 'propietario', 'por_aclarar']);
    expect(valores({ devolucion: true })).toEqual(['efectivo', 'banco', 'propietario']);
    expect(valores({ aclarar: true })).toEqual(['efectivo', 'banco', 'propietario', 'contador']);
  });

  it('a una sociedad le dice «socio» y sin tipo de persona deshabilita esa forma', () => {
    const deSociedad = opcionesDeForma({ ...contexto, tipoDePersona: 'juridica' })[2];
    expect(deSociedad?.texto).toContain('socio');
    expect(opcionesDeForma({ ...contexto, tipoDePersona: null })[2]?.deshabilitada).toBe(true);
  });
});
