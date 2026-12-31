import { describe, expect, it } from 'vitest';
import { RegistroModulos } from '../core/modulos-sistema/registro-modulos.js';
import { definicionesModulos } from '../indice.js';
import { configuracionDeCuentasPorCobrar } from './configuracion.js';
import { moduloCuentasPorCobrar } from './modulo.js';

describe('módulo de Ventas y cobros', () => {
  it('se llama «Ventas y cobros», depende de Terceros y usa las tablas de los módulos opcionales', () => {
    expect(moduloCuentasPorCobrar).toMatchObject({
      clave: 'cuentas-por-cobrar',
      nombre: 'Ventas y cobros',
      dependeDe: ['terceros'],
      usaTablasDe: [
        'inventarios',
        'libro-de-ventas',
        'libro-de-compras',
        'bancos',
        'planilla',
        'cuentas-por-pagar',
        'facturacion-fel',
        'produccion',
      ],
    });
    expect(() => new RegistroModulos(definicionesModulos)).not.toThrow();
  });

  it('declara un permiso por acción, sin `gestionar`, y ninguno solo de superacceso', () => {
    const permisos = moduloCuentasPorCobrar.permisos;
    const claves = permisos.map((permiso) => permiso.clave);

    expect(new Set(claves).size).toBe(claves.length);
    expect(claves.every((clave) => clave.startsWith('cuentas-por-cobrar.'))).toBe(true);
    expect(claves.some((clave) => clave.endsWith('.gestionar'))).toBe(false);
    expect(permisos.some((permiso) => permiso.soloSuperacceso)).toBe(false);
    expect(claves).toEqual(
      expect.arrayContaining([
        'cuentas-por-cobrar.ventas.vender-sin-turno',
        'cuentas-por-cobrar.productos.vender-sin-control',
        'cuentas-por-cobrar.funciones.configurar',
        'cuentas-por-cobrar.numeraciones.fijar-inicio',
        'cuentas-por-cobrar.pagos.registrar-retencion',
        'cuentas-por-cobrar.reportes-de-ventas.ver-control',
      ]),
    );
  });

  it('las cajas se asignan por usuario: el recurso con alcance usa sus propios permisos', () => {
    const claves = new Set(moduloCuentasPorCobrar.permisos.map((permiso) => permiso.clave));

    expect(moduloCuentasPorCobrar.recursosConAlcance).toHaveLength(1);
    const cajas = moduloCuentasPorCobrar.recursosConAlcance![0]!;
    expect(claves.has(cajas.permisoVerTodos)).toBe(true);
    expect(claves.has(cajas.permisoAsignar)).toBe(true);
    expect(cajas.alcance.recurso).toBe(cajas.clave);
  });

  it('la configuración usa claves del módulo y valores predeterminados válidos', () => {
    for (const variable of configuracionDeCuentasPorCobrar) {
      expect(variable.clave.startsWith('cuentas-por-cobrar.'), variable.clave).toBe(true);
      expect(variable.esquema.safeParse(variable.predeterminado).success, variable.clave).toBe(true);
    }
  });

  it('solo el aviso de anulaciones es de la cuenta (lo pidió el representante); el resto, de empresa o instalación', () => {
    const deLaCuenta = configuracionDeCuentasPorCobrar.filter((variable) => variable.niveles.includes('cuenta'));

    expect(deLaCuenta.map(({ clave, niveles }) => ({ clave, niveles }))).toEqual([
      { clave: 'cuentas-por-cobrar.fel.aviso_de_anulacion_a', niveles: ['cuenta'] },
    ]);
  });
});
