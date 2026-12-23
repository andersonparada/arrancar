import { describe, expect, it } from 'vitest';
import type { Enlace, LlaveDeEnlace } from '../servicios/enlaces.api';
import { consecuenciaDeQuitar, faltantesDelRol, filasDeRol } from './edicion-de-enlaces';
import { rolDePrueba as rol } from './roles-de-prueba';

const enlace = (nombreDelRol: string, llave: string): Enlace => ({
  id: `${nombreDelRol}-${llave}`,
  rol: nombreDelRol,
  llave,
  llaveNombre: llave,
  cuentaId: 'c1',
  cuentaCodigo: '1.1',
  cuentaNombre: 'Caja',
});

describe('roles que se enlazan solo por llave', () => {
  const causas: LlaveDeEnlace[] = [
    { llave: 'aporte', nombre: 'Aporte', activo: true },
    { llave: 'otra', nombre: 'Otra', activo: true },
  ];
  const entradas = rol('entradas_sin_compra', {
    admiteLlave: true,
    llaveObligatoria: true,
    cuentasPorLlave: { otra: { soloRubros: null, sinIngresos: false, siFalta: 'se usa el puente' } },
  });

  it('no ofrece cuenta general y solo falta la causa que no tiene otra regla', () => {
    const filas = filasDeRol(entradas, causas);
    expect(filas.map((f) => [f.llave, f.falta])).toEqual([
      ['aporte', true],
      ['otra', false],
    ]);
    expect(faltantesDelRol(entradas, causas)).toBe(1);
  });

  it('con esa causa enlazada no falta nada', () => {
    const completo = { ...entradas, enlaces: [enlace('entradas_sin_compra', 'aporte')] };
    expect(faltantesDelRol(completo, causas)).toBe(0);
  });

  it('sin la lista de causas avisa que falta', () => {
    expect(faltantesDelRol(entradas, null)).toBe(1);
  });

  it('quitar la de una causa con otra regla dice a dónde va', () => {
    const fila = filasDeRol(entradas, causas)[1]!;
    expect(consecuenciaDeQuitar(entradas, fila)).toContain('Sin cuenta propia, se usa el puente.');
  });
});

describe('la llave opcional de recuperación de costos', () => {
  const llaves: LlaveDeEnlace[] = [{ llave: 'recuperacion_de_costos', nombre: 'Recuperación', activo: true }];
  const otros = rol('otros_ingresos', {
    admiteLlave: true,
    soloIngresos: true,
    cuentasPorLlave: {
      recuperacion_de_costos: {
        soloRubros: null,
        sinIngresos: false,
        soloIngresos: true,
        siFalta: 'usa la cuenta general',
      },
    },
  });
  const con = (llave: string) => ({ ...otros, enlaces: [enlace('otros_ingresos', llave)] });

  it('no se cuenta como faltante y con solo ella la cuenta general sigue haciendo falta', () => {
    expect(filasDeRol(otros, llaves)[1]).toMatchObject({ falta: false, siFalta: 'usa la cuenta general' });
    expect(faltantesDelRol(con('recuperacion_de_costos'), llaves)).toBe(1);
    const general = { ...enlace('otros_ingresos', ''), llave: null };
    expect(faltantesDelRol({ ...otros, enlaces: [general] }, llaves)).toBe(0);
  });
});
