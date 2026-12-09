import { beforeAll, describe, expect, it } from 'vitest';
import { empresaConInicio } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/contabilidad/enlaces';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let cuentaDeGastoId: string;

const rolesListados = async () =>
  (await cuenta.propietario.get(RUTA)).cuerpo.map((rol: { rol: string }) => rol.rol) as string[];

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, {
    nombre: 'Finca',
    usuario: 'propietariodecultivos',
    modulos: ['terceros', 'contabilidad'],
  });
  await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  await cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '5',
    nombre: 'Gastos',
    esDeDetalle: false,
    naturaleza: 'deudora',
    tipo: 'resultados',
  });
  const creada = await cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '5.1',
    nombre: 'Pérdidas agrícolas',
    esDeDetalle: true,
    naturaleza: 'deudora',
    tipo: 'resultados',
    rubro: 'otros_gastos',
    claseDeFlujo: 'operacion',
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  cuentaDeGastoId = creada.cuerpo.id;
});

describe('roles de Cultivos en los enlaces contables', () => {
  it('sin el módulo Cultivos activo no se ofrecen sus roles', async () => {
    const roles = await rolesListados();

    expect(roles).toContain('puente_de_apertura');
    expect(roles).not.toContain('cultivos_en_proceso');
    expect(roles).not.toContain('perdidas_agricolas');
  });

  it('la base acepta enlazar un rol nuevo de Cultivos (la migración amplió el check de roles)', async () => {
    const respuesta = await cuenta.propietario.put(`${RUTA}/perdidas_agricolas`, {
      llave: null,
      cuentaId: cuentaDeGastoId,
    });

    expect([200, 201]).toContain(respuesta.estado);
    expect(respuesta.cuerpo).toMatchObject({ rol: 'perdidas_agricolas' });
  });

  it('un rol que no existe sigue rechazado', async () => {
    const respuesta = await cuenta.propietario.put(`${RUTA}/rol_inventado`, { llave: null, cuentaId: cuentaDeGastoId });

    expect(respuesta.estado).toBe(400);
  });
});
