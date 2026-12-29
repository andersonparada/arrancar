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

describe('gasto e ingreso con el mismo nombre', () => {
  const llaves = [{ llave: 'renta', nombre: 'Renta de tierra', activo: true }];

  it('cada fila dice de qué lado es', () => {
    const nombres = (clave: string) =>
      filasDeRol(rolDePrueba(clave, { admiteLlave: true, llaveObligatoria: true }), llaves).map((f) => f.nombre);

    expect(nombres('gasto_por_concepto')).toEqual(['Gasto: Renta de tierra']);
    expect(nombres('ingresos_por_ventas')).toEqual(['Ingreso: Renta de tierra']);
  });

  it('muestra el aviso que manda el servidor con la cuenta enlazada', () => {
    const enlace = { id: 'e', rol: 'gasto_por_concepto', llave: null, llaveNombre: null, cuentaId: 'c' };
    const rol = rolDePrueba('gasto_por_concepto', {
      enlaces: [{ ...enlace, cuentaCodigo: '2.1', cuentaNombre: 'Provisión', aviso: 'Es de pasivo.' }],
    });

    expect(notasDeLaFila(rol, filasDeRol(rol, [])[0]!)).toEqual(['Aviso: Es de pasivo.']);
  });
});
