import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/jornadas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;

const datos = (cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-03-01',
  localidadId,
  loteId: null,
  actividad: 'pesaje',
  responsable: 'Don Pedro',
  observaciones: null,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Jornadas', usuario: 'propietariojornadas', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'JOR-1');
});

describe('jornadas por API', () => {
  it('se abren, se listan, se cierran una vez y se eliminan con su auditoría', async () => {
    const creada = await cuenta.propietario.post(RUTA, datos());
    const id = creada.cuerpo.id as string;

    expect(creada.estado).toBe(201);
    expect(creada.cuerpo).toMatchObject({ cerrada: false, responsable: 'Don Pedro' });
    expect((await cuenta.propietario.get(RUTA)).cuerpo.map((j: { id: string }) => j.id)).toContain(id);
    expect((await cuenta.propietario.post(`${RUTA}/${id}/cierre`, {})).cuerpo.cerrada).toBe(true);
    expect((await cuenta.propietario.post(`${RUTA}/${id}/cierre`, {})).estado).toBe(400);

    expect((await cuenta.propietario.delete(`${RUTA}/${id}`)).estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    const auditadas = await comoPropietario(
      "select 1 from core.auditoria where recurso = 'ganaderia.jornadas' and registro_id = $1 and accion = 'eliminar'",
      [id],
    );
    expect(auditadas).toHaveLength(1);
  });

  it('rechaza una finca ajena, una actividad inventada y un campo de más', async () => {
    expect((await cuenta.propietario.post(RUTA, datos({ localidadId: crypto.randomUUID() }))).estado).toBe(404);
    expect((await cuenta.propietario.post(RUTA, datos({ actividad: 'baile' }))).estado).toBe(400);
    expect((await cuenta.propietario.post(RUTA, datos({ extra: 1 }))).estado).toBe(400);
  });

  it('eliminar pide el permiso de eliminar', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['ganaderia.jornadas.ver'],
    });
    const id = (await cuenta.propietario.post(RUTA, datos())).cuerpo.id as string;

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.delete(`${RUTA}/${id}`)).estado).toBe(403);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
  });
});
