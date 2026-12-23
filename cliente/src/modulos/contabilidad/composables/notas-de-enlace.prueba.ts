import { describe, expect, it } from 'vitest';
import { filasDeRol } from './edicion-de-enlaces';
import { notasDeLaFila } from './notas-de-enlace';
import { rolDePrueba } from './roles-de-prueba';

describe('notas de una fila de enlace', () => {
  const rol = rolDePrueba('entradas_sin_compra', {
    admiteLlave: true,
    llaveObligatoria: true,
    cuentasPorLlave: {
      existencia_inicial: { soloRubros: null, sinIngresos: true, siFalta: 'se usa la de apertura' },
    },
  });
  const llaves = [{ llave: 'existencia_inicial', nombre: 'Existencia inicial', activo: true }];

  it('junta lo que admite, lo que pasa sin cuenta y la ayuda', () => {
    const [fila] = filasDeRol(rol, llaves);
    expect(notasDeLaFila(rol, fila!)).toEqual([
      'No admite cuentas de ingresos.',
      'Sin cuenta propia, se usa la de apertura.',
      'Si esta mercadería la aportó el dueño, regístrela como aporte.',
    ]);
  });

  it('una fila sin reglas propias no dice nada', () => {
    const [general] = filasDeRol(rolDePrueba('libre'), []);
    expect(notasDeLaFila(rolDePrueba('libre'), general!)).toEqual([]);
  });
});
