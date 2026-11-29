import { describe, expect, it } from 'vitest';
import {
  clientesNuevosParaEnviar,
  edicionInicial,
  edicionNueva,
  hayProblemas,
  problemasDelClienteNuevo,
} from './datos-de-clientes-nuevos';

const cliente = (nombre: string, nit = '1', filas = 1) => ({ nit, nombre, filas });

describe('clientes nuevos de la bandeja', () => {
  it('propone persona con coma separada en apellidos y nombres', () => {
    expect(edicionNueva(cliente('Pérez López, Ana María'))).toMatchObject({
      tipo: 'individual',
      nombres: 'Ana María',
      apellidos: 'Pérez López',
      revisarContraElRtu: false,
    });
  });

  it('sin coma pone todo en nombres y pide revisar contra el RTU', () => {
    expect(edicionNueva(cliente('Ana Pérez'))).toMatchObject({
      nombres: 'Ana Pérez',
      apellidos: '',
      revisarContraElRtu: true,
    });
  });

  it('un nombre de sociedad se propone como jurídica', () => {
    const edicion = edicionNueva(cliente('Lácteos del Norte, S.A.'));
    expect(edicion).toMatchObject({
      tipo: 'juridica',
      razonSocial: 'Lácteos del Norte, S.A.',
      revisarContraElRtu: false,
    });
  });

  it('conserva lo escrito al cambiar la lista y suelta los NIT que ya no están', () => {
    const primera = edicionInicial([cliente('Ana', '1'), cliente('Beto', '2')], {});
    const editada = { ...primera, '1': { ...primera['1']!, nombres: 'Ana Lucía' } };
    const otra = edicionInicial([cliente('Ana', '1', 3)], editada);
    expect(Object.keys(otra)).toEqual(['1']);
    expect(otra['1']).toMatchObject({ nombres: 'Ana Lucía', filas: 3 });
  });

  it('pide corregir nombres vacíos o muy largos y no manda esos clientes', () => {
    const buena = edicionNueva(cliente('Ana', '1'));
    const mala = { ...edicionNueva(cliente('Beto', '2')), nombres: ' ' };
    expect(problemasDelClienteNuevo(mala).nombres).toBe('Escriba los nombres.');
    expect(problemasDelClienteNuevo({ ...buena, apellidos: 'x'.repeat(81) }).apellidos).toContain('Máximo 80');
    expect(hayProblemas({ '1': buena, '2': mala })).toBe(true);
    expect(clientesNuevosParaEnviar({ '1': buena, '2': mala })).toEqual({
      '1': { tipoDePersona: 'individual', nombres: 'Ana' },
    });
  });

  it('una razón social vacía es un problema solo en el tipo jurídica', () => {
    const base = edicionNueva(cliente('Ana', '1'));
    expect(problemasDelClienteNuevo({ ...base, razonSocial: '' })).toEqual({});
    expect(problemasDelClienteNuevo({ ...base, tipo: 'juridica', razonSocial: '' }).razonSocial).toBe(
      'Escriba la razón social.',
    );
  });
});
