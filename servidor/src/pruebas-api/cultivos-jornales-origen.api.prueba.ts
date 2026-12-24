/**
 * CU-JOR: con Planilla, «De Planilla» no se elige ni se ve desde la empresa (solo por instalación, hasta PL-11c); lo ya
 * guardado no estorba.
 */
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { bdPropietario } from '../modulos/core/base-datos/sembrado-de-prueba.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const CLAVE = 'cultivos.jornales.origen';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  ({ cuenta } = await armarEscenarioDeSiembras(entorno, 'propietariojornales', ['planilla']));
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
});

/** Lo que alguien pudo guardar antes de que la opción se retirara. */
const guardarPlanilla = () =>
  bdPropietario.execute(sql`insert into core.configuraciones (nivel, cuenta_id, empresa_id, clave, valor)
    values ('empresa', ${cuenta.cuentaId}, ${cuenta.empresaId}, ${CLAVE}, '"planilla"'::jsonb)`);

async function clavesListadas(): Promise<string[]> {
  const respuesta = await entorno.soporte.get('/api/configuracion');
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.map((v: { clave: string }) => v.clave);
}

describe('origen de los jornales', () => {
  it('no deja elegir «De Planilla»', async () => {
    const respuesta = await entorno.soporte.put(`/api/configuracion/${CLAVE}`, { nivel: 'empresa', valor: 'planilla' });

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('nivel_no_permitido');
  });

  it('no se lista, tampoco con un «planilla» ya guardado', async () => {
    await guardarPlanilla();

    const claves = await clavesListadas();

    expect(claves).toContain('cultivos.jornales.tarifa_diaria');
    expect(claves).not.toContain(CLAVE);
  });
});
