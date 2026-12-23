import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { anotarJornada, RUTA_DE_JORNADAS } from './planilla-cuadrillas.soporte.js';
import { usuarioDeLocalidades } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

/** PL-DIA-5a: el cruce con las jornadas de cuadrilla y quién puede ver y guardar un día. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let ajena: CuentaDePrueba;

const guardar = (cuerpo: unknown, cliente: ClienteApi = de.cuenta.propietario) =>
  cliente.post(dias.RUTA_DE_DIAS, cuerpo);
const nueva = () => dias.nuevaCuadrilla(de.cuenta, de.escenario);
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);

async function guardado(cuerpo: unknown) {
  const respuesta = await guardar(cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

async function rechazado(cuerpo: unknown, codigo: string) {
  const respuesta = await guardar(cuerpo);
  expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(codigo);
}

const sinRastroDelDia = async (cuadrillaId: string) =>
  expect(
    await comoPropietario('select id from planilla.dias_de_cuadrilla where cuadrilla_id = $1', [cuadrillaId]),
  ).toEqual([]);

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día cruzado', 'propietariodiacruzado');
  const modulos = ['terceros', 'planilla'];
  ajena = await darDeAltaCuenta(entorno, { nombre: 'El día ajeno', usuario: 'propietarioeldiaajeno', modulos });
}, 120_000);

describe('cruce con las jornadas de cuadrilla', () => {
  it('con una jornada anotada no se anota el día, y al revés tampoco', async () => {
    const conJornada = await nueva();
    const { localidadId } = de.escenario;
    await anotarJornada(de.cuenta, { cuadrillaId: conJornada, localidadId, fecha: '2026-03-13' });
    const cuerpo = dia({ cuadrillaId: conJornada, fecha: '2026-03-13', personas: [dias.presente(de.gente[11]!)] });
    await rechazado(cuerpo, 'cuadrilla_con_jornada');

    const conDia = await nueva();
    await guardado(dia({ cuadrillaId: conDia, fecha: '2026-03-13', personas: [dias.presente(de.gente[11]!)] }));
    const jornada = await de.cuenta.propietario.post(RUTA_DE_JORNADAS, {
      cuadrillaId: conDia,
      localidadId,
      fecha: '2026-03-13',
      personas: 2,
    });
    expect(jornada.cuerpo.error?.codigo, JSON.stringify(jornada.cuerpo)).toBe('cuadrilla_con_dos_registros');

    const deOtroDia = { cuadrillaId: conDia, localidadId, fecha: '2026-03-14' };
    const jornadaId = await anotarJornada(de.cuenta, deOtroDia);
    const movida = await de.cuenta.propietario.post(`${RUTA_DE_JORNADAS}/${jornadaId}/corregir`, {
      ...deOtroDia,
      fecha: '2026-03-13',
      personas: 2,
      motivo: 'Se anotó con la fecha equivocada',
    });
    expect(movida.cuerpo.error?.codigo, JSON.stringify(movida.cuerpo)).toBe('cuadrilla_con_dos_registros');
  });
});

describe('seguridad del día', () => {
  it('quien no ve la finca no abre ni guarda, y otra empresa no encuentra la cuadrilla', async () => {
    const cuadrillaId = await nueva();
    const otraFinca = await prepararEscenario(de.cuenta);
    const caporal = await usuarioDeLocalidades(entorno, de.cuenta, {
      nombre: 'Caporal',
      permisos: ['planilla.dias-de-cuadrilla.crear'],
      localidadIds: [otraFinca.localidadId],
    });
    const cuerpo = dia({ cuadrillaId, fecha: '2026-03-16', personas: [dias.presente(de.gente[12]!)] });
    const consulta = `cuadrillaId=${cuadrillaId}&localidadId=${de.escenario.localidadId}&fecha=2026-03-16`;
    expect((await caporal.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`)).estado).toBe(404);
    expect((await guardar(cuerpo, caporal)).estado).toBe(404);
    expect((await guardar(cuerpo, ajena.propietario)).estado).toBe(404);
    await sinRastroDelDia(cuadrillaId);
  });

  it('cada finca y cada empresa ven solo sus filas del día', async () => {
    const [propias] = await comoPropietario<{ n: string }>(
      'select count(*) as n from planilla.dias_de_cuadrilla where empresa_id = $1',
      [ajena.empresaId],
    );
    expect(Number(propias!.n)).toBe(0);
    const tablas = await comoPropietario<{ tablename: string; policies: string }>(
      `select tablename, count(*) as policies from pg_policies
        where schemaname = 'planilla' and tablename like '%del_dia' or tablename = 'dias_de_cuadrilla'
        group by tablename order by tablename`,
      [],
    );
    expect(tablas.map((t) => [t.tablename, Number(t.policies)])).toEqual([
      ['asistencias_del_dia', 3],
      ['borradores_del_dia', 2],
      ['dias_de_cuadrilla', 3],
      ['renglones_del_dia', 3],
      ['revisiones_del_dia', 3],
      ['tarjetas_del_dia', 3],
    ]);
  });
});
