/**
 * PL-0b y PL-CR: lo que las migraciones 0046 y 0048 hacen con los conceptos de sistema de Planilla: converge a la semilla de dominio,
 * adopta un concepto sin clave con el mismo nombre (aunque cambie mayúsculas, acentos o espacios), no duplica ni
 * pisa uno que ya tiene la clave, es repetible y no toca empresas sin catálogo.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { pideAprobacionPorOmision } from '../modulos/bancos/dominio/concepto.js';
import { CONCEPTOS_DE_SISTEMA } from '../modulos/bancos/dominio/conceptos-iniciales.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const MIGRACIONES = [
  new URL('../modulos/bancos/migraciones/0046_conceptos_de_planilla.sql', import.meta.url),
  new URL('../modulos/bancos/migraciones/0048_grupos_de_planilla_del_flujo.sql', import.meta.url),
];
const CLAVES = [
  'pago_de_planilla',
  'efectivo_para_planilla',
  'devolucion_de_efectivo_para_planilla',
  'faltante_de_efectivo_de_planilla',
  'pago_de_cuotas_igss',
  'pago_de_isr_retenido',
  'pago_de_retencion_a_tercero',
  'anticipo_de_salario',
];
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

const sentencias = (): string[] =>
  MIGRACIONES.flatMap((migracion) =>
    readFileSync(migracion, 'utf8')
      .split('--> statement-breakpoint')
      .filter((s) => s.trim()),
  );

const correrMigracion = async (): Promise<void> => {
  for (const sentencia of sentencias()) await comoPropietario(sentencia, []);
};

const borrarLosDePlanilla = (empresaId: string) =>
  comoPropietario('delete from bancos.conceptos where empresa_id = $1 and clave_de_sistema = any($2)', [
    empresaId,
    CLAVES,
  ]);

interface Fila {
  clave_de_sistema: string | null;
  nombre: string;
  aplica_a: string;
  actividad_de_flujo: string;
  grupo_de_flujo: string | null;
  pide_aprobacion: boolean;
  activo: boolean;
}

const filasDePlanilla = (empresaId: string) =>
  comoPropietario<Fila>(
    `select clave_de_sistema, nombre, aplica_a, actividad_de_flujo, grupo_de_flujo, pide_aprobacion, activo
     from bancos.conceptos where empresa_id = $1 and clave_de_sistema = any($2) order by clave_de_sistema`,
    [empresaId, CLAVES],
  );

const esperadoDeDominio = (clave: string) => {
  const datos = CONCEPTOS_DE_SISTEMA.find((c) => c.claveDeSistema === clave)!.datos;
  return [
    datos.nombre,
    datos.aplicaA,
    datos.actividadDeFlujo,
    datos.grupoDeFlujo ?? null,
    pideAprobacionPorOmision({ claveDeSistema: clave, esCargoBancario: datos.esCargoBancario }),
  ];
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Migra PL', usuario: 'propietariomigrapl', modulos: ['bancos'] });
  await conceptoGeneral(cuenta.propietario);
});

describe('migración 0046: conceptos de sistema de Planilla', () => {
  it('sobre un catálogo sin ellos, deja los ocho como la semilla de dominio y es repetible', async () => {
    await borrarLosDePlanilla(cuenta.empresaId);
    await correrMigracion();
    await correrMigracion();
    const filas = await filasDePlanilla(cuenta.empresaId);
    expect(filas.map((f) => f.clave_de_sistema)).toEqual([...CLAVES].sort());
    for (const f of filas) {
      expect([f.nombre, f.aplica_a, f.actividad_de_flujo, f.grupo_de_flujo, f.pide_aprobacion]).toEqual(
        esperadoDeDominio(f.clave_de_sistema!),
      );
      expect(f.activo).toBe(true);
    }
  });

  it('adopta un concepto sin clave con el mismo nombre (normalizado), lo reactiva y no lo duplica', async () => {
    await borrarLosDePlanilla(cuenta.empresaId);
    await comoPropietario(
      `insert into bancos.conceptos (empresa_id, nombre, aplica_a, actividad_de_flujo, activo)
       values ($1, '  PAGO  DE   Planilla ', 'ambos', 'inversion', false)`,
      [cuenta.empresaId],
    );
    await correrMigracion();
    const filas = await filasDePlanilla(cuenta.empresaId);
    expect(filas).toHaveLength(8);
    const adoptado = filas.find((f) => f.clave_de_sistema === 'pago_de_planilla')!;
    expect(adoptado.nombre).toBe('  PAGO  DE   Planilla ');
    expect([adoptado.aplica_a, adoptado.actividad_de_flujo, adoptado.grupo_de_flujo, adoptado.activo]).toEqual(
      esperadoDeDominio('pago_de_planilla').slice(1, 4).concat(true),
    );
    const [repetidos] = await comoPropietario<{ n: string }>(
      `select count(*) as n from bancos.conceptos where empresa_id = $1 and core.nombre_normalizado(nombre) = 'pago de planilla'`,
      [cuenta.empresaId],
    );
    expect(repetidos!.n).toBe('1');
  });

  it('no pisa un concepto que ya tiene la clave ni inserta otro igual', async () => {
    await borrarLosDePlanilla(cuenta.empresaId);
    await correrMigracion();
    await comoPropietario(
      `update bancos.conceptos set nombre = 'Sueldos de la finca', grupo_de_flujo = 'Otro', pide_aprobacion = false
       where empresa_id = $1 and clave_de_sistema = 'pago_de_planilla'`,
      [cuenta.empresaId],
    );
    await correrMigracion();
    const filas = await filasDePlanilla(cuenta.empresaId);
    expect(filas).toHaveLength(8);
    const pago = filas.find((f) => f.clave_de_sistema === 'pago_de_planilla')!;
    expect([pago.nombre, pago.grupo_de_flujo, pago.pide_aprobacion]).toEqual(['Sueldos de la finca', 'Otro', false]);
  });

  it('no toca una empresa sin catálogo', async () => {
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'Sin catalogo PL',
      usuario: 'propietariosincatpl',
      modulos: ['bancos'],
    });
    await comoPropietario('delete from bancos.conceptos where empresa_id = $1', [otra.empresaId]);
    await correrMigracion();
    const [fila] = await comoPropietario<{ n: string }>(
      'select count(*) as n from bancos.conceptos where empresa_id = $1',
      [otra.empresaId],
    );
    expect(fila!.n).toBe('0');
  });
});

describe('migración 0048: grupos del flujo de las retenciones y el faltante de planilla', () => {
  it('pasa los grupos de la 0046 a los del contador y respeta el que la empresa ya cambió', async () => {
    await borrarLosDePlanilla(cuenta.empresaId);
    await correrMigracion();
    const poner = (clave: string, grupo: string) =>
      comoPropietario(
        'update bancos.conceptos set grupo_de_flujo = $3 where empresa_id = $1 and clave_de_sistema = $2',
        [cuenta.empresaId, clave, grupo],
      );
    await poner('pago_de_isr_retenido', 'Pago de impuestos');
    await poner('pago_de_retencion_a_tercero', 'Retenciones de planilla pagadas a terceros');
    await poner('faltante_de_efectivo_de_planilla', 'Mi grupo de faltantes');

    await correrMigracion();

    const grupos = new Map(
      (await filasDePlanilla(cuenta.empresaId)).map((f) => [f.clave_de_sistema, f.grupo_de_flujo]),
    );
    expect(grupos.get('pago_de_isr_retenido')).toBe('Retenciones de planilla pagadas');
    expect(grupos.get('pago_de_retencion_a_tercero')).toBe('Retenciones de planilla pagadas');
    expect(grupos.get('faltante_de_efectivo_de_planilla')).toBe('Mi grupo de faltantes');
  });
});
