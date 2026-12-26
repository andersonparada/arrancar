import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { ArchivoDeInstalacion } from '../modulos/core/configuracion/infraestructura/archivo-de-instalacion.js';
import { RegistroModulos } from '../modulos/core/modulos-sistema/registro-modulos.js';
import { definicionesModulos } from '../modulos/indice.js';
import { CREDENCIALES_SOPORTE } from '../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../pruebas-api/soporte/entorno-api.js';
import { cargarDemo } from './carga.js';
import { configuracionDeInstalacion } from './carpeta.js';
import type { SesionesDeDemo } from './cliente.js';
import { comprobarCuenta } from './comprobar-cuentas.js';
import { CUENTAS_DE_DEMO, type CuentaDeDemo } from './cuentas-datos.js';

/** DEMO-1: las tres cuentas vacías, con sus empresas, roles y usuarios, por la API. */
const entorno = usarEntornoApi();
const [finca, comercio, oficina] = CUENTAS_DE_DEMO as [CuentaDeDemo, CuentaDeDemo, CuentaDeDemo];
let sesiones: SesionesDeDemo;

beforeAll(async () => {
  const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
  sesiones = await cargarDemo(entorno.app, credenciales);
}, 120_000);

describe('las cuentas de la demo', () => {
  it('pasan la comprobación', async () => {
    for (const cuenta of [finca, comercio, oficina])
      await expect(comprobarCuenta(cuenta, sesiones)).resolves.toEqual([]);
  });

  it('cada empleado entra con la contraseña de la demo sin que se le pida cambiarla', async () => {
    for (const { usuario } of [finca, comercio, oficina].flatMap((cuenta) => cuenta.empleados)) {
      const sesion = await (await sesiones.de(usuario)).get<{ usuario: Record<string, unknown> }>('/api/sesion');
      expect(sesion.usuario.debeCambiarContrasena, usuario).toBeFalsy();
    }
  });

  it('el caporal no ve montos y la cajera no anota fechas pasadas', async () => {
    const caporal = await (await sesiones.de('fincacaporal')).get<{ permisos: string[] }>('/api/sesion');
    expect(caporal.permisos).not.toContain('planilla.montos.ver');
    const cajera = await (await sesiones.de('tiendacajera')).get<{ permisos: string[] }>('/api/sesion');
    expect(cajera.permisos).not.toContain('cuentas-por-cobrar.ventas.retrofechar');
    expect(cajera.permisos).not.toContain('cuentas-por-cobrar.ventas.vender-sin-turno');
  });

  it('cada empresa queda con su régimen desde el inicio', async () => {
    const duena = await sesiones.de('oficinacontadora');
    const empresas = await duena.get<{ id: string; nombre: string }[]>('/api/empresas');
    const regimenes: unknown[] = [];
    for (const { nombre } of oficina.empresas) {
      const { id } = empresas.find((empresa) => empresa.nombre === nombre)!;
      regimenes.push(await duena.get(`/api/libro-de-compras/empresas/${id}/datos-fiscales`));
    }
    expect(JSON.stringify(regimenes)).toContain('utilidades');
    expect(JSON.stringify(regimenes)).toContain('pequeno_contribuyente');
    expect(regimenes).toHaveLength(3);
  });

  it('la comprobación falla y dice qué no coincide', async () => {
    const alterada = { ...comercio, modulos: [...comercio.modulos, 'contabilidad'] };
    const diferencias = await comprobarCuenta(alterada, sesiones);
    expect(diferencias).toContain('tiendadueno: no coinciden los módulos activos.');
  });
});

describe('la configuración de instalación de la demo', () => {
  it('la aplicación la acepta', () => {
    const ruta = join(mkdtempSync(join(tmpdir(), 'demo-')), 'instalacion.json');
    writeFileSync(ruta, JSON.stringify(configuracionDeInstalacion()));
    expect(() => new ArchivoDeInstalacion().cargar(ruta, new RegistroModulos(definicionesModulos))).not.toThrow();
  });
});
