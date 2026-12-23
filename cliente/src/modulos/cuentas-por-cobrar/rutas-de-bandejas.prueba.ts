import { describe, expect, it } from 'vitest';
import { resolverAcceso, type SesionParaAcceso } from '@/modulos/core/acceso/reglas-de-acceso';
import { ENTRADAS_DE_BANDEJAS, RUTAS_DE_BANDEJAS } from './rutas-de-bandejas';

const FUNCION = 'cuentas-por-cobrar.funciones.control_de_existencias';

const sesion = (cambios: Partial<SesionParaAcceso> = {}): SesionParaAcceso => ({
  autenticado: true,
  esSuperacceso: false,
  empresa: { id: 'e1' },
  puede: () => true,
  moduloActivo: () => true,
  funcionEncendida: () => true,
  ...cambios,
});

const abrir = (nombre: string, quien: SesionParaAcceso) => {
  const ruta = RUTAS_DE_BANDEJAS.find((candidata) => candidata.name === nombre)!;
  return resolverAcceso({ meta: ruta.meta!, name: nombre, fullPath: ruta.path }, quien);
};

describe('«Por descargar» solo con control de existencias', () => {
  const sinFuncion = sesion({ funcionEncendida: (clave) => clave !== FUNCION });
  const sinInventarios = sesion({ moduloActivo: (clave) => clave !== 'inventarios' });

  it('no se abre ni escribiendo su dirección', () => {
    expect(abrir('cuentas-por-cobrar.por-descargar', sesion())).toBe(true);
    expect(abrir('cuentas-por-cobrar.por-descargar', sinFuncion)).toMatchObject({ name: 'sin-permiso' });
    expect(abrir('cuentas-por-cobrar.por-descargar', sinInventarios)).toMatchObject({ name: 'sin-permiso' });
  });

  it('su entrada de menú pide lo mismo y el menú del día no depende de Inventarios', () => {
    const entrada = ENTRADAS_DE_BANDEJAS.find((e) => e.ruta === '/cuentas-por-cobrar/por-descargar');
    expect(entrada).toMatchObject({ requiereModulo: 'inventarios', requiereFuncion: FUNCION });
    expect(abrir('cuentas-por-cobrar.menus', sinInventarios)).toBe(true);
    expect(abrir('cuentas-por-cobrar.menus', sinFuncion)).toBe(true);
  });
});
