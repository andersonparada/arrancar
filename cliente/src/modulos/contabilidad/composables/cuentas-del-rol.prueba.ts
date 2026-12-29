import { describe, expect, it } from 'vitest';
import type { RolDeEnlace } from '../servicios/enlaces.api';
import { cuentaDePrueba } from './cuentas-de-prueba';
import { cuentasDeLaFila, textoDeCuentasAdmitidas } from './cuentas-del-rol';
import { rolDePrueba } from './roles-de-prueba';

const cuentas = [
  cuentaDePrueba('1.1', { rubro: 'inventarios' }),
  cuentaDePrueba('1.2', { rubro: 'otros_activos' }),
  cuentaDePrueba('3.1', { rubro: 'capital', naturaleza: 'acreedora' }),
  cuentaDePrueba('4.1', { rubro: 'otros_ingresos', tipo: 'resultados', naturaleza: 'acreedora' }),
  cuentaDePrueba('5.1', { rubro: 'costo_de_ventas', tipo: 'resultados' }),
  cuentaDePrueba('9.1'),
];
const codigos = (rol: RolDeEnlace, llave: string | null) =>
  cuentasDeLaFila(rol, llave, cuentas).map((cuenta) => cuenta.codigo);

const entradas = rolDePrueba('entradas_sin_compra', {
  admiteLlave: true,
  llaveObligatoria: true,
  cuentasPorLlave: {
    aporte: { soloRubros: ['capital'], sinIngresos: true },
    existencia_inicial: { soloRubros: null, sinIngresos: true },
  },
});

describe('cuentas que admite cada fila', () => {
  it('sin reglas ofrece todas', () => {
    expect(codigos(rolDePrueba('libre'), null)).toHaveLength(cuentas.length);
    expect(textoDeCuentasAdmitidas(rolDePrueba('libre'), null)).toBeNull();
  });

  it('con rubros del rol ofrece solo los suyos, sin las cuentas que no tienen rubro', () => {
    const inventario = rolDePrueba('inventario', { soloRubros: ['inventarios', 'otros_activos'] });
    expect(codigos(inventario, 'mercaderia')).toEqual(['1.1', '1.2']);
    expect(textoDeCuentasAdmitidas(inventario, null)).toBe('Solo cuentas de: Inventarios, Otros activos.');
  });

  it('la llave con reglas propias manda sobre las del rol', () => {
    expect(codigos(entradas, 'aporte')).toEqual(['3.1']);
    expect(codigos(entradas, 'otra')).toHaveLength(cuentas.length);
  });

  it('la que solo admite ingresos, en el rol o en la llave, deja las de resultados acreedoras', () => {
    const otros = rolDePrueba('otros_ingresos', {
      admiteLlave: true,
      soloIngresos: true,
      cuentasPorLlave: { recuperacion_de_costos: { soloRubros: null, sinIngresos: false, soloIngresos: true } },
    });
    expect(codigos(otros, null)).toEqual(['4.1']);
    expect(codigos(otros, 'recuperacion_de_costos')).toEqual(['4.1']);
    expect(textoDeCuentasAdmitidas(otros, 'recuperacion_de_costos')).toBe('Solo cuentas de ingresos.');
  });

  it('un rol que no admite ingresos los quita también de su cuenta general', () => {
    expect(codigos(rolDePrueba('faltantes', { sinIngresos: true }), null)).not.toContain('4.1');
  });

  it('la que no admite ingresos deja el resto', () => {
    expect(codigos(entradas, 'existencia_inicial')).toEqual(['1.1', '1.2', '3.1', '5.1', '9.1']);
    expect(textoDeCuentasAdmitidas(entradas, 'existencia_inicial')).toBe('No admite cuentas de ingresos.');
  });
});

describe('el gasto por concepto decide por rubro', () => {
  const rol = rolDePrueba('gasto_por_concepto', { sinIngresos: true, ingresosPorRubro: true });
  const conDescuentos = [
    cuentaDePrueba('4.1', { rubro: 'otros_ingresos', tipo: 'resultados', naturaleza: 'acreedora' }),
    cuentaDePrueba('4.9', { rubro: null, tipo: 'resultados', naturaleza: 'acreedora' }),
    cuentaDePrueba('5.9', { rubro: 'costo_de_ventas', tipo: 'resultados', naturaleza: 'acreedora' }),
  ];

  it('no ofrece ingresos y sí una acreedora de costo', () => {
    expect(cuentasDeLaFila(rol, null, conDescuentos).map(({ codigo }) => codigo)).toEqual(['5.9']);
  });
});
