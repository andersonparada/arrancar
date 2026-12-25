/**
 * PL-11c: soporte fija «De Planilla» y su fecha por empresa, con motivo y rastro. Sin Planilla no se ofrece, y la fecha
 * no puede caer dentro de una planilla aprobada cuya mano de obra no llegó a las siembras.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const ORIGEN = 'cultivos.jornales.origen';
const DESDE = 'cultivos.jornales.origen_desde';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  ({ cuenta } = await armarEscenarioDeSiembras(entorno, 'propietariojornales', ['planilla']));
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
});

const fijar = (clave: string, valor: string, motivo?: string) =>
  entorno.soporte.put(`/api/configuracion/${clave}`, { nivel: 'empresa', valor, motivo });

const sesion = async () => (await cuenta.propietario.get('/api/sesion')).cuerpo;

describe('origen de los jornales', () => {
  it('pide motivo', async () => {
    const respuesta = await fijar(ORIGEN, 'planilla');

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('motivo_de_configuracion_requerido');
  });

  it('se fija por empresa con su fecha, queda auditado y la sesión lo dice', async () => {
    expect((await fijar(ORIGEN, 'planilla', 'Empieza el día de la cuadrilla')).estado).toBe(204);
    expect((await fijar(DESDE, '2027-01-04', 'Empieza el día de la cuadrilla')).estado).toBe(204);

    expect(JSON.stringify(await sesion())).toContain('"cultivos.jornales.de_planilla_desde":"2027-01-04"');
    const rastro = await comoPropietario<{ registro_id: string }>(
      `select registro_id from core.auditoria where empresa_id = $1 and recurso = 'cultivos.configuracion' order by 1`,
      [cuenta.empresaId],
    );
    expect(rastro.map((r) => r.registro_id)).toEqual([ORIGEN, DESDE]);
  });
});
