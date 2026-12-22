/**
 * AB-1: lo que la migración 0041 hace con lo que ya existía: la columna `bancos.conceptos.pide_aprobacion` y el reparto
 * de los permisos de las aprobaciones por rol y por usuario.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONCEPTOS_RESERVADOS_POR_MODULO } from '../modulos/bancos/dominio/conceptos-reservados.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const MIGRACION = new URL('../modulos/bancos/migraciones/0041_aprobaciones.sql', import.meta.url);
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Concepto AB',
    usuario: 'propietarioconceptoab',
    modulos: ['bancos'],
  });
  await conceptoGeneral(cuenta.propietario);
});

describe('bancos.conceptos.pide_aprobacion', () => {
  const sentenciaDeRelleno = () => {
    const sql = readFileSync(MIGRACION, 'utf8');
    const inicio = sql.indexOf('UPDATE "bancos"."conceptos"');
    return sql.slice(inicio, sql.indexOf('--> statement-breakpoint', inicio));
  };

  /**
   * La lista fija de la 0041 deja sin aprobación los reservados que llegaron después (los de Planilla). En el orden
   * real la 0047 y la 0051 los insertan ya con su valor; aquí, como ya existían, se les vuelve a poner el que ellas les dan.
   */
  const reponerLosDePlanilla = () =>
    comoPropietario(
      `update bancos.conceptos set pide_aprobacion = true
       where clave_de_sistema in ('pago_de_planilla', 'pago_de_cuotas_igss',
         'pago_de_isr_retenido', 'pago_de_retencion_a_tercero', 'anticipo_de_salario',
         'cobro_a_trabajador', 'reintegro_a_trabajador')`,
      [],
    );

  it('los conceptos que ya existían piden aprobación salvo los cargos del banco y los de sistema', async () => {
    const [cargo] = await comoPropietario<{ id: string }>(
      `insert into bancos.conceptos (empresa_id, nombre, aplica_a, actividad_de_flujo, es_cargo_bancario)
       values ($1, 'Comisión de prueba', 'debito', 'operacion', true) returning id`,
      [cuenta.empresaId],
    );
    const [comun] = await comoPropietario<{ id: string }>(
      `insert into bancos.conceptos (empresa_id, nombre, aplica_a, actividad_de_flujo)
       values ($1, 'Pago común de prueba', 'debito', 'operacion') returning id`,
      [cuenta.empresaId],
    );
    await comoPropietario(sentenciaDeRelleno(), []);
    await comoPropietario(sentenciaDeRelleno(), []);
    await reponerLosDePlanilla();
    const pide = async (id: string) =>
      (
        await comoPropietario<{ pide_aprobacion: boolean }>(
          'select pide_aprobacion from bancos.conceptos where id = $1',
          [id],
        )
      )[0]!.pide_aprobacion;
    expect(await pide(cargo!.id)).toBe(false);
    expect(await pide(comun!.id)).toBe(true);
    const [deSistema] = await comoPropietario<{ n: string }>(
      `select count(*) as n from bancos.conceptos
       where clave_de_sistema is not null and not (clave_de_sistema = any($1)) and pide_aprobacion`,
      [Object.keys(CONCEPTOS_RESERVADOS_POR_MODULO)],
    );
    expect(deSistema!.n).toBe('0');
  });

  it('los reservados por un módulo, que se eligen a mano con el módulo apagado, sí piden aprobación (salvo los cargos del banco)', async () => {
    // «Depósito de efectivo cobrado» nace en la 0044, después de la 0041 que este relleno repite: no la conoce.
    const [sinAprobar] = await comoPropietario<{ n: string; claves: string | null }>(
      `select count(*) as n, string_agg(distinct clave_de_sistema, ',') as claves from bancos.conceptos where clave_de_sistema = any($1) and clave_de_sistema <> 'deposito_de_efectivo_cobrado' and not es_cargo_bancario and not pide_aprobacion`,
      [Object.keys(CONCEPTOS_RESERVADOS_POR_MODULO)],
    );
    expect(sinAprobar!.claves).toBeNull();
    const [anticipo] = await comoPropietario<{ pide_aprobacion: boolean }>(
      `select pide_aprobacion from bancos.conceptos where empresa_id = $1 and clave_de_sistema = 'anticipo_por_liquidar'`,
      [cuenta.empresaId],
    );
    expect(anticipo!.pide_aprobacion).toBe(true);
  });

  it('los conceptos que se siembran después siguen la misma regla', async () => {
    const [sembrados] = await comoPropietario<{ n: string }>(
      `select count(*) as n from bancos.conceptos
       where empresa_id = $1 and (es_cargo_bancario or (clave_de_sistema is not null and not (clave_de_sistema = any($2))))
         and pide_aprobacion`,
      [cuenta.empresaId, Object.keys(CONCEPTOS_RESERVADOS_POR_MODULO)],
    );
    expect(sembrados!.n).toBe('0');
    const [sugeridos] = await comoPropietario<{ n: string }>(
      `select count(*) as n from bancos.conceptos
       where empresa_id = $1 and nombre = 'Impuestos' and pide_aprobacion`,
      [cuenta.empresaId],
    );
    expect(sugeridos!.n).toBe('1');
  });
});

describe('migración 0041: permisos de las aprobaciones', () => {
  it('los reciben, por rol y por usuario, quienes tenían el permiso base; «aprobar» no se reparte', async () => {
    const miCuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Migra AB',
      usuario: 'propietariomigraab',
      modulos: ['bancos'],
    });
    const pares: Array<[string[], string, string]> = [
      [['bancos.movimientos.ver'], 'bancos.solicitudes.ver', 'Mira'],
      [['bancos.notas.crear'], 'bancos.solicitudes.registrar-referencia', 'Anota'],
      [['bancos.transferencias.crear'], 'bancos.solicitudes.registrar-referencia', 'Transfiere'],
      [['bancos.movimientos.exportar'], 'bancos.solicitudes.exportar', 'Baja'],
    ];
    for (const [base, , nombre] of pares)
      await crearUsuarioConPermisos(entorno, miCuenta, { nombres: nombre, apellidos: 'Migra', permisos: base });
    const [directo] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      miCuenta.usuario,
    ]);
    await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
      miCuenta.cuentaId,
      directo!.id,
      'bancos.notas.crear',
    ]);
    const roles = (permiso: string) =>
      comoPropietario<{ nombre: string }>(
        `select r.nombre from core.rol_permisos rp join core.roles r on r.id = rp.rol_id
         where rp.permiso = $1 and r.cuenta_id = $2 order by r.nombre`,
        [permiso, miCuenta.cuentaId],
      );
    expect(await roles('bancos.solicitudes.ver')).toEqual([]);

    const sql = readFileSync(MIGRACION, 'utf8');
    for (let vez = 0; vez < 2; vez += 1)
      for (const sentencia of sql.slice(sql.indexOf('INSERT INTO "core"')).split('--> statement-breakpoint'))
        await comoPropietario(sentencia, []);

    expect(await roles('bancos.solicitudes.ver')).toEqual([{ nombre: 'Rol de Mira' }]);
    expect(await roles('bancos.solicitudes.exportar')).toEqual([{ nombre: 'Rol de Baja' }]);
    expect(await roles('bancos.solicitudes.registrar-referencia')).toEqual([
      { nombre: 'Rol de Anota' },
      { nombre: 'Rol de Transfiere' },
    ]);
    expect(await roles('bancos.solicitudes.aprobar')).toEqual([]);
    const directos = await comoPropietario(
      `select 1 from core.usuario_permisos where permiso = 'bancos.solicitudes.registrar-referencia' and cuenta_id = $1`,
      [miCuenta.cuentaId],
    );
    expect(directos).toHaveLength(1);
  });
});
