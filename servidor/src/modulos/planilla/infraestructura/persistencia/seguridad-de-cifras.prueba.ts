/**
 * Prueba de integración contra PostgreSQL (S3, `docs/modulos/diseno-planilla.md` §3.4): las cifras de la ley son de toda
 * la instalación, así que solo las agrega el superacceso. Una cuenta que insertara una sola fila cambiaría la tasa del IGSS
 * o el salario mínimo de todas las demás.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../../configuracion.js';
import { codigoDeError } from '../../../core/base-datos/multimoneda-de-core.soporte.js';
import { migrarModulos } from '../../../core/base-datos/migrador.js';
import { definicionesModulos } from '../../../indice.js';

let propietario: pg.Client;
let aplicacion: pg.Client;
let usuarioComun: string;
let usuarioDeSoporte: string;

const NUEVA_TASA = `insert into planilla.parametros_legales (clave, vigente_desde, version, valor, fuente)
  values ('irtra_pct', '2099-01-01', 1, 9, 'prueba de seguridad')`;

const crearUsuario = async (usuario: string, superacceso: boolean): Promise<string> =>
  (
    await propietario.query<{ id: string }>(
      `insert into core.usuarios (usuario, nombres, hash_contrasena, es_superacceso) values ($1, 'P', 'x', $2) returning id`,
      [usuario, superacceso],
    )
  ).rows[0]!.id;

/** Corre una consulta como la aplicación, con ese usuario en la transacción, y la deshace siempre. */
async function comoUsuario(usuarioId: string | null, consulta: string): Promise<string | undefined> {
  await aplicacion.query('begin');
  try {
    await aplicacion.query(`select set_config('app.usuario_id', $1, true)`, [usuarioId ?? '']);
    return await codigoDeError(aplicacion.query(consulta));
  } finally {
    await aplicacion.query('rollback');
  }
}

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  aplicacion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await propietario.connect();
  await aplicacion.connect();
  await propietario.query(`delete from core.usuarios where usuario in ('plseguridadcomun', 'plseguridadsoporte')`);
  usuarioComun = await crearUsuario('plseguridadcomun', false);
  usuarioDeSoporte = await crearUsuario('plseguridadsoporte', true);
});

afterAll(async () => {
  await propietario.query(`delete from core.usuarios where usuario in ('plseguridadcomun', 'plseguridadsoporte')`);
  await propietario.end();
  await aplicacion.end();
});

describe('core.es_superacceso_de_la_transaccion', () => {
  const pregunta = async (usuarioId: string | null): Promise<boolean> => {
    await aplicacion.query('begin');
    try {
      await aplicacion.query(`select set_config('app.usuario_id', $1, true)`, [usuarioId ?? '']);
      const { rows } = await aplicacion.query<{ es: boolean }>('select core.es_superacceso_de_la_transaccion() as es');
      return rows[0]!.es;
    } finally {
      await aplicacion.query('rollback');
    }
  };

  it('dice la verdad del usuario de la transacción y falso si no hay ninguno o no existe', async () => {
    expect(await pregunta(usuarioDeSoporte)).toBe(true);
    expect(await pregunta(usuarioComun)).toBe(false);
    expect(await pregunta(null)).toBe(false);
    expect(await pregunta('00000000-0000-4000-8000-000000000000')).toBe(false);
  });

  it('solo la aplicación puede ejecutarla, no `public`', async () => {
    const { rows } = await propietario.query<{ grantee: string }>(
      `select grantee from information_schema.routine_privileges
       where routine_schema = 'core' and routine_name = 'es_superacceso_de_la_transaccion' and privilege_type = 'EXECUTE'`,
    );

    expect(rows.map((fila) => fila.grantee).sort()).toEqual(expect.arrayContaining(['arrancar_app']));
    expect(rows.map((fila) => fila.grantee)).not.toContain('PUBLIC');
  });
});

describe('insertar una cifra de la ley', () => {
  it('un usuario de cuenta que inserta directo recibe 42501 (RLS), y nadie sin usuario tampoco', async () => {
    expect(await comoUsuario(usuarioComun, NUEVA_TASA)).toBe('42501');
    expect(await comoUsuario(null, NUEVA_TASA)).toBe('42501');
  });

  it('el superacceso sí puede insertar', async () => {
    expect(await comoUsuario(usuarioDeSoporte, NUEVA_TASA)).toBeUndefined();
  });

  it('en las otras cuatro tablas rige la misma política', async () => {
    const intentos = [
      `insert into planilla.salarios_minimos (actividad, circunscripcion, vigente_desde, version, diario, mensual, fuente)
       values ('agricola', 1, '2099-01-01', 1, 1, 1, 'prueba')`,
      `insert into planilla.circunscripciones (departamento_codigo, circunscripcion, vigente_desde, version, fuente)
       values ('01', 1, '2099-01-01', 1, 'prueba')`,
      `insert into planilla.escala_de_suspension_sin_igss (antiguedad_minima_meses, meses_cubiertos, porcentaje, vigente_desde, version, fuente)
       values (1, 1, 50, '2099-01-01', 1, 'prueba')`,
      `insert into planilla.asuetos_laborales (fecha, efecto, nombre, version, fuente)
       values ('2099-01-01', 'quita', 'prueba', 1, 'prueba')`,
    ];
    for (const intento of intentos) {
      expect(await comoUsuario(usuarioComun, intento), intento).toBe('42501');
      expect(await comoUsuario(usuarioDeSoporte, intento), intento).toBeUndefined();
    }
  });

  it('ni el superacceso cambia o borra lo ya cargado: la aplicación solo agrega', async () => {
    const cambiar = `update planilla.parametros_legales set valor = 99 where clave = 'igss_laboral_pct'`;
    const borrar = 'delete from planilla.salarios_minimos';

    expect(await comoUsuario(usuarioDeSoporte, cambiar)).toBe('42501');
    expect(await comoUsuario(usuarioDeSoporte, borrar)).toBe('42501');
  });
});

describe('la semilla 2026', () => {
  it('trae las tasas, los mínimos, las 22 circunscripciones y los tres escalones del art. 67', async () => {
    // Otras pruebas del mismo worker pueden agregar filas de otras vigencias: solo se cuenta la semilla.
    const cuenta = async (tabla: string) =>
      Number(
        (
          await propietario.query<{ n: string }>(
            `select count(*) as n from planilla.${tabla}
              where vigente_desde = '2026-01-01' and version = 1 and fuente not like 'Acuerdo de %'`,
          )
        ).rows[0]!.n,
      );

    expect(await cuenta('salarios_minimos')).toBe(6);
    expect(await cuenta('circunscripciones')).toBe(22);
    expect(await cuenta('escala_de_suspension_sin_igss')).toBe(3);
    expect(await cuenta('parametros_legales')).toBe(23);
    const { rows } = await propietario.query<{ valor: string }>(
      `select valor from planilla.parametros_legales where clave = 'igss_laboral_pct' and vigente_desde = '2026-01-01'`,
    );
    expect(rows).toEqual([{ valor: '4.8300' }, { valor: '4.8300' }]);
  });

  it('PL-PROV: se carga el 8.33 % de la provisión de indemnización para que una empresa nueva pueda calcular', async () => {
    const { rows } = await propietario.query(
      `select valor from planilla.parametros_legales
        where clave = 'provision_indemnizacion_fiscal_pct' and vigente_desde = '2026-01-01' and version = 1`,
    );

    expect(rows).toEqual([{ valor: '8.3300' }]);
  });

  it('PL-CR: el límite común del embargo se llama embargo_comun_max_pct y ya no existe el nombre viejo', async () => {
    const { rows } = await propietario.query<{ clave: string; valor: string }>(
      `select clave, valor from planilla.parametros_legales
        where vigente_desde = '2026-01-01' and clave like 'embargo%' and version = (
          select max(version) from planilla.parametros_legales p where p.clave = parametros_legales.clave and p.vigente_desde = '2026-01-01')
        order by clave`,
    );

    expect(rows).toEqual([
      { clave: 'embargo_adicional_con_alimentos_pct', valor: '10.0000' },
      { clave: 'embargo_alimentos_max_pct', valor: '50.0000' },
      { clave: 'embargo_comun_max_pct', valor: '35.0000' },
      { clave: 'embargo_total_max_con_alimentos_pct', valor: '50.0000' },
    ]);
  });

  it('PL-CR: la escala del art. 67 tiene su versión 2 (más de 2 meses, 6 y 9 → 3) y la 1 queda como estaba', async () => {
    const { rows } = await propietario.query(
      `select antiguedad_minima_meses as meses, comparacion, meses_cubiertos as cubre, version
         from planilla.escala_de_suspension_sin_igss where vigente_desde = '2026-01-01' order by version, antiguedad_minima_meses`,
    );

    expect(rows).toEqual([
      { meses: 2, comparacion: 'mayor_o_igual', cubre: 1, version: 1 },
      { meses: 6, comparacion: 'mayor_o_igual', cubre: 2, version: 1 },
      { meses: 9, comparacion: 'mayor_o_igual', cubre: 4, version: 1 },
      { meses: 2, comparacion: 'mayor', cubre: 1, version: 2 },
      { meses: 6, comparacion: 'mayor_o_igual', cubre: 2, version: 2 },
      { meses: 9, comparacion: 'mayor_o_igual', cubre: 3, version: 2 },
    ]);
  });

  it('PL-CR: las 22 circunscripciones tienen versión 2 sin «por cotejar» y se siembran las cifras del finiquito', async () => {
    const circunscripciones = await propietario.query(
      `select count(*)::int as n from planilla.circunscripciones where version = 2 and fuente not like '%cotejar%'`,
    );
    const finiquito = await propietario.query(
      `select clave, valor from planilla.parametros_legales
        where clave in ('aguinaldo_pct', 'bono_14_pct', 'vacaciones_dias_por_anio', 'vacaciones_meses_promedio_agricola',
          'vacaciones_meses_promedio_general', 'vacaciones_dias_minimos_trabajados', 'contrato_verbal_dias_max') order by clave`,
    );

    expect(circunscripciones.rows).toEqual([{ n: 22 }]);
    expect(finiquito.rows).toEqual([
      { clave: 'aguinaldo_pct', valor: '100.0000' },
      { clave: 'bono_14_pct', valor: '100.0000' },
      { clave: 'contrato_verbal_dias_max', valor: '60.0000' },
      { clave: 'vacaciones_dias_minimos_trabajados', valor: '150.0000' },
      { clave: 'vacaciones_dias_por_anio', valor: '15.0000' },
      { clave: 'vacaciones_meses_promedio_agricola', valor: '3.0000' },
      { clave: 'vacaciones_meses_promedio_general', valor: '12.0000' },
    ]);
  });

  it('PL-FT: se siembra el máximo de períodos anteriores del finiquito en 2 (CT art. 264)', async () => {
    const { rows } = await propietario.query(
      `select valor from planilla.parametros_legales where clave = 'finiquito_periodos_anteriores_max'`,
    );

    expect(rows).toEqual([{ valor: '2.0000' }]);
  });

  it('el mínimo de maquila de la circunscripción 2 es el de §22.2: Q105.90 diarios y Q3,221.10 mensuales', async () => {
    const { rows } = await propietario.query(
      `select diario, mensual from planilla.salarios_minimos where actividad = 'exportadora_maquila' and circunscripcion = 2 and vigente_desde = '2026-01-01' and version = 1`,
    );

    expect(rows).toEqual([{ diario: '105.90', mensual: '3221.10' }]);
  });
});
