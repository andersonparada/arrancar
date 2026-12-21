import type pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionQueSeDeshace, rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let trabajadorId: string;
let proteccionId: string;

const TABLA = 'planilla.protecciones_de_maternidad';
const TODO_EL_ALCANCE = 'empresas.localidades,planilla.grupos-de-pago';

/** Corre la consulta como `arrancar_app` con la empresa y, si se pide, la puerta de los datos sensibles abierta. */
function comoApp<T>(consulta: (conexion: pg.Client) => Promise<T>, opciones: { sensibles?: boolean } = {}): Promise<T> {
  return enTransaccionQueSeDeshace({ cuentaId: cuenta.cuentaId }, async (conexion) => {
    await conexion.query(
      `select set_config('app.empresa_id', $1, true), set_config('app.alcance_total', $2, true),
              set_config('app.datos_sensibles', $3, true)`,
      [cuenta.empresaId, TODO_EL_ALCANCE, opciones.sensibles ? 'si' : ''],
    );
    return consulta(conexion);
  });
}

const contar = (conexion: pg.Client) =>
  conexion.query<{ n: string }>(`select count(*) as n from ${TABLA}`).then(({ rows }) => Number(rows[0]!.n));

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Base de la proteccion',
    usuario: 'propietariobaseproteccion',
    modulos: ['terceros', 'planilla'],
  });
  const escenario = await prepararEscenario(cuenta);
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }),
  );
  trabajadorId = alta.cuerpo.trabajador.id;
  const registro = await cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/embarazo-y-lactancia`, {
    fechaDeAviso: '2026-06-01',
    fechaDeCertificacion: '2026-06-10',
  });
  proteccionId = registro.cuerpo.id;
});

describe('la tabla de protecciones de maternidad en la base', () => {
  it('sin la variable de datos sensibles la aplicación no ve ninguna fila, aunque sea de su empresa', async () => {
    expect(await comoApp(contar)).toBe(0);
    expect(await comoApp(contar, { sensibles: true })).toBe(1);
  });

  it('la aplicación no borra y solo reescribe fechas, cierre, autorización y anulación', async () => {
    const reescribe = (columna: string, valor: string) =>
      comoApp((conexion) => conexion.query(`update ${TABLA} set ${columna} = $1`, [valor]).then(() => 'permitido'), {
        sensibles: true,
      }).catch((error: pg.DatabaseError) => error.code);

    expect(
      await comoApp((c) => c.query(`delete from ${TABLA}`).catch((e: pg.DatabaseError) => e.code), { sensibles: true }),
    ).toBe('42501');
    expect(await reescribe('relacion_id', '8f1d9b1e-0000-4000-8000-000000000000')).toBe('42501');
    expect(await reescribe('trabajador_id', '8f1d9b1e-0000-4000-8000-000000000000')).toBe('42501');
    expect(await reescribe('fecha_probable_de_parto', '2026-12-01')).toBe('permitido');
  });

  it.each([
    [
      'la certificación anterior al aviso',
      'fecha_de_certificacion',
      "'2026-05-01'",
      'protecciones_de_maternidad_certificacion_valida',
    ],
    [
      'el cierre anterior al aviso',
      'fecha_fin_de_proteccion',
      "'2026-05-01'",
      'protecciones_de_maternidad_cierre_valido',
    ],
    [
      'el fin de la lactancia sin parto real',
      'fecha_fin_de_lactancia',
      "'2027-01-01'",
      'protecciones_de_maternidad_lactancia_valida',
    ],
    ['un juzgado sin expediente ni fecha', 'juzgado', "'Juzgado'", 'protecciones_de_maternidad_autorizacion_valida'],
  ])('el check rechaza %s', async (_nombre, ...[columna, valor, restriccion]) => {
    const rechazo = await rechazoDe({}, `update ${TABLA} set ${columna} = ${valor} where id = '${proteccionId}'`, {
      comoDueno: true,
    });

    expect(rechazo?.restriccion).toBe(restriccion);
  });

  it('las funciones responden sin abrir la tabla y solo de la empresa de la transacción', async () => {
    const protegidas = (conexion: pg.Client) =>
      conexion.query(
        `select * from planilla.personas_con_proteccion(array['${trabajadorId}']::uuid[], '2026-09-01', array[]::uuid[])`,
      );

    const propia = await comoApp(protegidas);
    const ajena = await enTransaccionQueSeDeshace({ cuentaId: cuenta.cuentaId }, async (conexion) => {
      await conexion.query(`select set_config('app.empresa_id', '8f1d9b1e-0000-4000-8000-000000000000', true)`);
      return protegidas(conexion);
    });
    const antesDelAviso = await comoApp((c) =>
      c.query(
        `select * from planilla.personas_con_proteccion(array['${trabajadorId}']::uuid[], '2026-05-31', array[]::uuid[])`,
      ),
    );

    expect(propia.rows).toEqual([
      { trabajador_id: trabajadorId, proteccion_id: proteccionId, autorizada: false, autorizacion_posterior: false },
    ]);
    expect(ajena.rows).toEqual([]);
    expect(antesDelAviso.rows).toEqual([]);
  });

  it('borrar la persona con el registro falla por la llave: el caso de uso es quien lo impide antes', async () => {
    const rechazo = await rechazoDe({}, `delete from planilla.trabajadores where id = '${trabajadorId}'`, {
      comoDueno: true,
    });

    expect(rechazo).not.toBeNull();
    const filas = await comoPropietario(`select 1 from ${TABLA} where id = $1`, [proteccionId]);
    expect(filas).toHaveLength(1);
  });
});
