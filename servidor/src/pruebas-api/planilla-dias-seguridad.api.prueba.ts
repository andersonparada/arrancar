import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { anotarJornada, RUTA_DE_JORNADAS } from './planilla-cuadrillas.soporte.js';
import { usuarioDeLocalidades } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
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

  it('la pantalla no trae en las tarjetas a quien el usuario no ve', async () => {
    const cuadrillaId = await nueva();
    const [queda, seVa] = [de.gente[14]!, de.gente[15]!];
    await guardado(
      dia({
        cuadrillaId,
        fecha: '2026-03-18',
        personas: [dias.presente(queda), dias.presente(seVa)],
        tarjetas: [dias.tarjeta(de.formas.porDia, [queda, seVa])],
      }),
    );
    const otraFinca = await prepararEscenario(de.cuenta);
    await comoPropietario(
      `update planilla.condiciones c set localidad_id = $1 from planilla.relaciones_laborales r
        where r.id = c.relacion_id and r.trabajador_id = $2`,
      [otraFinca.localidadId, seVa],
    );
    const caporal = await usuarioDeLocalidades(entorno, de.cuenta, {
      nombre: 'Mirador',
      permisos: ['planilla.dias-de-cuadrilla.crear'],
      localidadIds: [de.escenario.localidadId],
    });
    const consulta = `cuadrillaId=${cuadrillaId}&localidadId=${de.escenario.localidadId}&fecha=2026-03-19`;

    const { cuerpo } = await caporal.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);

    expect(cuerpo.tarjetas[0].personas).toEqual([queda]);
    expect(JSON.stringify(cuerpo)).not.toContain(seVa);
  });

  it('como la aplicación, otra empresa, otra finca, otro grupo y el borrador ajeno no dejan ver nada', async () => {
    const cuadrillaId = await nueva();
    const persona = de.gente[13]!;
    const sinPrecio = await dias.crearForma(de.cuenta, { forma: 'destajo', unidad: 'red' });
    const cuerpo = dia({
      cuadrillaId,
      fecha: '2026-03-15',
      personas: [dias.presente(persona)],
      tarjetas: [dias.tarjeta(sinPrecio, [persona])],
    });
    await guardado(cuerpo);
    const borrador = { cuadrillaId, localidadId: de.escenario.localidadId, fecha: '2026-03-17' };
    const puesto = await de.cuenta.propietario.put(`${dias.RUTA_DE_DIAS}/borrador`, {
      ...borrador,
      contenido: { personas: [], tarjetas: [] },
    });
    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(200);
    const [dueno] = await comoPropietario<{ usuario_id: string; cuenta_id: string }>(
      `select b.usuario_id, e.cuenta_id from planilla.borradores_del_dia b
         join core.empresas e on e.id = b.empresa_id where b.cuadrilla_id = $1`,
      [cuadrillaId],
    );
    const propia = { cuentaId: dueno!.cuenta_id, empresaId: de.cuenta.empresaId, usuarioId: dueno!.usuario_id };
    const todo = 'empresas.localidades,planilla.grupos-de-pago';
    const [otraCuenta] = await comoPropietario<{ cuenta_id: string }>(
      'select cuenta_id from core.empresas where id = $1',
      [ajena.empresaId],
    );
    const TABLAS = [
      'dias_de_cuadrilla',
      'asistencias_del_dia',
      'tarjetas_del_dia',
      'renglones_del_dia',
      'revisiones_del_dia',
      'borradores_del_dia',
    ];
    const contar = async (sesion: Parameters<typeof comoAplicacion>[0]) => {
      const cuantas: number[] = [];
      for (const tabla of TABLAS) {
        const [fila] = await comoAplicacion<{ n: string }>(sesion, {
          sql: `select count(*) as n from planilla.${tabla}`,
          parametros: [],
        });
        cuantas.push(Number(fila!.n));
      }
      return cuantas;
    };

    expect((await contar({ ...propia, alcanceTotal: todo })).every((n) => n > 0)).toBe(true);
    const otraEmpresa = { cuentaId: otraCuenta!.cuenta_id, empresaId: ajena.empresaId, alcanceTotal: todo };
    expect(await contar(otraEmpresa)).toEqual([0, 0, 0, 0, 0, 0]);
    /** Alguien sin ninguna finca ni grupo asignados. */
    const sinNada = { ...propia, usuarioId: randomUUID() };
    const sinLaFinca = await contar({ ...sinNada, alcanceTotal: 'planilla.grupos-de-pago' });
    expect(sinLaFinca.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
    const sinElGrupo = await contar({ ...sinNada, alcanceTotal: 'empresas.localidades' });
    expect(sinElGrupo.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
    const deOtroUsuario = await contar({ ...propia, usuarioId: '', alcanceTotal: todo });
    expect(deOtroUsuario[5]).toBe(0);

    const planillaId = (await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 1)).id;
    const [diaSinPrecio] = await comoPropietario<{ id: string }>(
      'select id from planilla.dias_de_cuadrilla where cuadrilla_id = $1',
      [cuadrillaId],
    );
    const funciones = [
      { sql: 'select * from planilla.dias_pendientes_de_la_planilla($1)', parametros: [planillaId] },
      { sql: 'select * from planilla.intervinientes_de_los_dias($1)', parametros: [planillaId] },
      { sql: 'select * from planilla.precios_usados_en_la_planilla($1)', parametros: [planillaId] },
      {
        sql: `select * from planilla.dias_trabajados_en_la_semana($1::uuid[], '2026-03-01', '2026-03-31')`,
        parametros: [[persona]],
      },
      {
        sql: `select * from planilla.dias_sin_completar_para_finiquito($1::uuid[], array['2026-03-31']::date[])`,
        parametros: [[persona]],
      },
      {
        sql: `select * from planilla.con_finiquito_aprobado($1::uuid[], '2026-03-15')`,
        parametros: [[persona]],
      },
      { sql: 'select * from planilla.pagos_del_dia($1)', parametros: [diaSinPrecio!.id] },
    ];
    for (const funcion of funciones) expect(await comoAplicacion(otraEmpresa, funcion)).toEqual([]);
    const [pendientes] = await comoAplicacion<{ n: string }>(propia, {
      sql: 'select count(*) as n from planilla.dias_pendientes_de_la_planilla($1)',
      parametros: [planillaId],
    });
    expect(Number(pendientes!.n)).toBeGreaterThan(0);
    for (const cuantos of [0, -1, null]) {
      const depurar = { sql: 'select planilla.depurar_borradores_del_dia($1)', parametros: [cuantos] };
      await expect(comoAplicacion(propia, depurar)).rejects.toThrow('dias_no_validos');
    }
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
