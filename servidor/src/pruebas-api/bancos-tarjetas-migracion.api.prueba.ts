/**
 * TC-1: lo que la migración 0042 hace con lo que ya existía: el relleno de `conciliaciones.hasta`, los tres conceptos
 * de sistema (repetible, sin pisar nada) y el reparto de los permisos del reporte de consumos por documentar.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONCEPTOS_DE_SISTEMA } from '../modulos/bancos/dominio/conceptos-iniciales.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const MIGRACION = new URL('../modulos/bancos/migraciones/0042_tarjetas_de_credito.sql', import.meta.url);
const CLAVES = ['pago_de_tarjeta_de_credito', 'adelanto_de_tarjeta_de_credito', 'consumo_por_documentar'];
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

/** Las sentencias de la migración desde la que contiene `desde`, sin las que alteran el esquema. */
const sentenciasDesde = (desde: string): string[] => {
  const sql = readFileSync(MIGRACION, 'utf8');
  return sql
    .slice(sql.indexOf(desde))
    .split('--> statement-breakpoint')
    .filter((s) => s.trim());
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Migra TC', usuario: 'propietariomigratc', modulos: ['bancos'] });
  await conceptoGeneral(cuenta.propietario);
});

describe('migración 0042: período de las conciliaciones', () => {
  it('el relleno pone el último día del mes de cada conciliación', async () => {
    const cuentaId = await crearCuentaSinSaldo(cuenta.propietario);
    const meses: Array<[number, string]> = [
      [2, '2028-02-29'],
      [11, '2026-11-30'],
      [12, '2026-12-31'],
    ];
    for (const [mes] of meses)
      await comoPropietario(
        `insert into bancos.conciliaciones (empresa_id, cuenta_bancaria_id, anio, mes, hasta)
         values ($1, $2, $3, $4, '2000-01-01')`,
        [cuenta.empresaId, cuentaId, mes === 2 ? 2028 : 2026, mes],
      );
    await comoPropietario(
      `update bancos.conciliaciones set hasta = (make_date(anio, mes, 1) + interval '1 month' - interval '1 day')::date
       where cuenta_bancaria_id = $1`,
      [cuentaId],
    );
    const filas = await comoPropietario<{ mes: number; hasta: string }>(
      `select mes, to_char(hasta, 'YYYY-MM-DD') as hasta from bancos.conciliaciones where cuenta_bancaria_id = $1 order by mes`,
      [cuentaId],
    );
    expect(filas.map((f) => [f.mes, f.hasta])).toEqual(meses);
  });

  it('el relleno de la migración usa esa misma fórmula', () => {
    const [relleno] = sentenciasDesde('-- TC-1: el período');
    expect(relleno).toContain(`(make_date("anio", "mes", 1) + interval '1 month' - interval '1 day')::date`);
  });
});

describe('migración 0042: conceptos de sistema', () => {
  it('coinciden con los de dominio y no pisan nada si se repite', async () => {
    const del = (clave: string) => CONCEPTOS_DE_SISTEMA.find((c) => c.claveDeSistema === clave)!.datos;
    for (const clave of CLAVES) {
      const datos = del(clave);
      expect(datos.nombre).toBeTruthy();
    }
    const antes = await comoPropietario<{ clave_de_sistema: string }>(
      'select clave_de_sistema from bancos.conceptos where empresa_id = $1 and clave_de_sistema = any($2)',
      [cuenta.empresaId, CLAVES],
    );
    expect(antes.map((c) => c.clave_de_sistema).sort()).toEqual([...CLAVES].sort());
    for (let vez = 0; vez < 2; vez += 1)
      for (const sentencia of sentenciasDesde('-- TC-1: tres conceptos').slice(0, 2))
        await comoPropietario(sentencia, []);
    const [fila] = await comoPropietario<{ n: string }>(
      'select count(*) as n from bancos.conceptos where empresa_id = $1 and clave_de_sistema = any($2)',
      [cuenta.empresaId, CLAVES],
    );
    expect(fila!.n).toBe('3');
  });

  it('los de la migración tienen la misma clasificación que los de dominio y no piden aprobación', async () => {
    await comoPropietario(
      `delete from bancos.conceptos where empresa_id = $1 and clave_de_sistema = 'adelanto_de_tarjeta_de_credito'`,
      [cuenta.empresaId],
    );
    for (const sentencia of sentenciasDesde('-- TC-1: tres conceptos').slice(0, 2))
      await comoPropietario(sentencia, []);
    const filas = await comoPropietario<{
      clave_de_sistema: string;
      nombre: string;
      aplica_a: string;
      actividad_de_flujo: string;
      grupo_de_flujo: string | null;
      pide_aprobacion: boolean;
    }>(
      `select clave_de_sistema, nombre, aplica_a, actividad_de_flujo, grupo_de_flujo, pide_aprobacion
       from bancos.conceptos where empresa_id = $1 and clave_de_sistema = any($2)`,
      [cuenta.empresaId, CLAVES],
    );
    expect(filas).toHaveLength(3);
    for (const fila of filas) {
      const datos = CONCEPTOS_DE_SISTEMA.find((c) => c.claveDeSistema === fila.clave_de_sistema)!.datos;
      expect([fila.nombre, fila.aplica_a, fila.actividad_de_flujo, fila.grupo_de_flujo]).toEqual([
        datos.nombre,
        datos.aplicaA,
        datos.actividadDeFlujo,
        datos.grupoDeFlujo,
      ]);
      expect(fila.pide_aprobacion).toBe(false);
    }
  });
});

describe('migración 0042: permisos del reporte de consumos por documentar', () => {
  it('los reciben, por rol y por usuario, quienes ven o exportan movimientos; es repetible', async () => {
    const miCuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Permisos TC',
      usuario: 'propietariopermisostc',
      modulos: ['bancos'],
    });
    await crearUsuarioConPermisos(entorno, miCuenta, {
      nombres: 'Mira',
      apellidos: 'Tarjeta',
      permisos: ['bancos.movimientos.ver'],
    });
    await crearUsuarioConPermisos(entorno, miCuenta, {
      nombres: 'Baja',
      apellidos: 'Tarjeta',
      permisos: ['bancos.movimientos.exportar'],
    });
    const [directo] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      miCuenta.usuario,
    ]);
    await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
      miCuenta.cuentaId,
      directo!.id,
      'bancos.movimientos.ver',
    ]);
    for (let vez = 0; vez < 2; vez += 1)
      for (const sentencia of sentenciasDesde('INSERT INTO "core"."rol_permisos"').filter((s) =>
        s.includes('consumos-por-documentar'),
      ))
        await comoPropietario(sentencia, []);
    const roles = (permiso: string) =>
      comoPropietario<{ nombre: string }>(
        `select r.nombre from core.rol_permisos rp join core.roles r on r.id = rp.rol_id
         where rp.permiso = $1 and r.cuenta_id = $2 order by r.nombre`,
        [permiso, miCuenta.cuentaId],
      );
    expect((await roles('bancos.consumos-por-documentar.ver')).length).toBeGreaterThan(0);
    expect((await roles('bancos.consumos-por-documentar.exportar')).length).toBeGreaterThan(0);
    const [fila] = await comoPropietario<{ n: string }>(
      `select count(*) as n from core.usuario_permisos where cuenta_id = $1 and usuario_id = $2 and permiso = 'bancos.consumos-por-documentar.ver'`,
      [miCuenta.cuentaId, directo!.id],
    );
    expect(fila!.n).toBe('1');
  });
});
