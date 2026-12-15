import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, RUTA_DE_RETIROS, fijarTopeDeRetiros } from './planilla-pagos.soporte.js';
import {
  darDeAltaLaSegundaLocalidad,
  planillaDeDosLocalidades,
  type EscenarioDeDosLocalidades,
  type PlanillaDeDosLocalidades,
} from './planilla-pagos-alcance.soporte.js';

/**
 * §5.24 [S12]: las funciones `security definer` de pagos y retiros cuentan por la empresa de la sesión, nunca por un
 * parámetro: la misma pregunta hecha desde otra cuenta no encuentra nada.
 */
const entorno = usarEntornoApi();
let propia: CuentaDePrueba;
let ajena: CuentaDePrueba;
let dos: EscenarioDeDosLocalidades;
let antes: PlanillaDeDosLocalidades;
let despues: PlanillaDeDosLocalidades;
let pagoId: string;
let retiroId: string;
const sesion = (cuenta: CuentaDePrueba) => ({ cuentaId: cuenta.cuentaId, empresaId: cuenta.empresaId });

const preguntar = <T extends Record<string, unknown>>(
  cuenta: CuentaDePrueba,
  consulta: string,
  parametros: unknown[],
) => comoAplicacion<T>(sesion(cuenta), { sql: consulta, parametros });

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  const modulos = ['terceros', 'planilla', 'bancos'];
  propia = await darDeAltaCuenta(entorno, { nombre: 'Pagos propia', usuario: 'propietariofuncpagospropia', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Pagos ajena', usuario: 'propietariofuncpagosajena', modulos });
  const base = await prepararPlanilla(propia);
  dos = await darDeAltaLaSegundaLocalidad(propia, {
    escenario: base,
    localidadB: (await prepararEscenario(propia)).localidadId,
  });
  await fijarTopeDeRetiros(entorno, propia.empresaId, 'sin_tope');
  const aprobador = await crearUsuarioConPermisos(entorno, propia, {
    nombres: 'Aprobador',
    apellidos: 'De funciones',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  antes = await planillaDeDosLocalidades(propia, { dos, semana: 0, aprobador });
  despues = await planillaDeDosLocalidades(propia, { dos, semana: 1, aprobador });
  const banco = await cuentaConChequera(propia.propietario, 'Funciones de pagos', '50000.00');
  const pago = await propia.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
    reciboIds: [despues.reciboA, despues.reciboB],
    cuentaBancariaId: banco.cuentaBancariaId,
  });
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
  pagoId = pago.cuerpo.id;
  const custodioId = (await propia.propietario.get('/api/sesion')).cuerpo.usuario.id as string;
  const retiro = await propia.propietario.post(RUTA_DE_RETIROS, {
    forma: 'cheque',
    chequeraId: banco.chequeraId,
    monto: '3000.00',
    custodioUsuarioId: custodioId,
  });
  expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
  retiroId = retiro.cuerpo.id;
  const reparto = await propia.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/repartir`, {
    reciboIds: [antes.reciboA],
  });
  expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

describe('planilla.recibos_por_pagar_de_la_planilla', () => {
  it('cuenta los recibos vigentes pendientes de la planilla de la empresa de la sesión', async () => {
    const consulta = 'select planilla.recibos_por_pagar_de_la_planilla($1::uuid) as r';

    expect((await preguntar<{ r: number }>(propia, consulta, [antes.planillaId]))[0]!.r).toBe(1);
    expect((await preguntar<{ r: number }>(ajena, consulta, [antes.planillaId]))[0]!.r).toBe(0);
  });
});

describe('planilla.trabajadores_con_cuenta_repetida', () => {
  it('encuentra a quienes comparten cuenta en la empresa de la sesión y no en otra', async () => {
    const consulta = 'select trabajador_id from planilla.trabajadores_con_cuenta_repetida(array[$1::uuid, $2::uuid])';
    const parametros = [dos.trabajadorA, dos.trabajadorB];

    const propios = await preguntar<{ trabajador_id: string }>(propia, consulta, parametros);
    const ajenos = await preguntar<{ trabajador_id: string }>(ajena, consulta, parametros);

    expect(propios.map((fila) => fila.trabajador_id).sort()).toEqual([...parametros].sort());
    expect(ajenos).toEqual([]);
  });
});

describe('planilla.recibos_de_los_pagos', () => {
  it('cuenta los recibos de cada pago de la empresa de la sesión y no los de otra', async () => {
    const consulta = 'select pago_id, total from planilla.recibos_de_los_pagos(array[$1::uuid])';

    const propios = await preguntar<{ pago_id: string; total: number }>(propia, consulta, [pagoId]);
    const ajenos = await preguntar<{ pago_id: string; total: number }>(ajena, consulta, [pagoId]);

    expect(propios).toEqual([{ pago_id: pagoId, total: 2 }]);
    expect(ajenos).toEqual([]);
  });
});

describe('planilla.entregas_pendientes_del_retiro', () => {
  it('cuenta las entregas sin marcar del retiro de la empresa de la sesión y no las de otra', async () => {
    const consulta = 'select planilla.entregas_pendientes_del_retiro($1::uuid) as r';

    expect((await preguntar<{ r: number }>(propia, consulta, [retiroId]))[0]!.r).toBe(1);
    expect((await preguntar<{ r: number }>(ajena, consulta, [retiroId]))[0]!.r).toBe(0);
  });
});
