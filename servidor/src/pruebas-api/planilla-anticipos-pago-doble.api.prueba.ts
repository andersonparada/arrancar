/**
 * Pagar un anticipo «por pagar» dos veces a la vez (§31.4, punto 1): la fila del descuento se bloquea y el segundo pago
 * recibe 409; con la misma clave de idempotencia un reintento devuelve lo ya hecho. Un solo movimiento en Bancos.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { PERMISOS_BASE_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const PERMISOS = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.descuentos.ver',
  'planilla.montos.ver',
  'planilla.anticipos.pagar',
];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let pagador1: ClienteApi;
let pagador2: ClienteApi;
let cuentaBancaria: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Pago doble de anticipos',
    usuario: 'propietariopagodoble',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  escenario = await prepararPlanilla(cuenta);
  pagador1 = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Primero',
    apellidos: 'Paga',
    permisos: PERMISOS,
  });
  pagador2 = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Segundo',
    apellidos: 'Paga',
    permisos: PERMISOS,
  });
  cuentaBancaria = (await cuentaConChequera(cuenta.propietario, 'Pago doble', '50000.00')).cuentaBancariaId;
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'bloquear',
  });
});

async function anticipoPorPagar(): Promise<string> {
  const registrado = await cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '400.00',
    forma: 'transferencia',
    cuentaBancariaId: cuentaBancaria,
  });
  expect(registrado.cuerpo.descuento.estado, JSON.stringify(registrado.cuerpo)).toBe('por_pagar');
  return registrado.cuerpo.descuento.id;
}

const pagar = (cliente: ClienteApi, id: string, extra: Record<string, unknown> = {}) =>
  cliente.post(`/api/planilla/anticipos/${id}/pagar`, {
    forma: 'transferencia',
    cuentaBancariaId: cuentaBancaria,
    ...extra,
  });

const movimientosDe = async (id: string) =>
  Number(
    (
      await comoPropietario<{ n: string }>(
        `select count(*)::text as n from bancos.movimientos where documento_de_origen_id = $1`,
        [id],
      )
    )[0]?.n,
  );

const accionesDe = async (id: string) =>
  (
    await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where registro_id = $1 and accion = 'pagar'`,
      [id],
    )
  ).length;

describe('pagar un anticipo por pagar dos veces a la vez', () => {
  it('uno paga, el otro recibe 409 y queda un solo movimiento de Bancos', async () => {
    const id = await anticipoPorPagar();

    const [uno, otro] = await Promise.all([pagar(pagador1, id), pagar(pagador2, id)]);

    const estados = [uno.estado, otro.estado].sort();
    expect(estados, JSON.stringify([uno.cuerpo, otro.cuerpo])).toEqual([200, 409]);
    const rechazado = uno.estado === 409 ? uno : otro;
    expect(rechazado.cuerpo.error.codigo).toBe('anticipo_no_esta_por_pagar');
    expect(await movimientosDe(id)).toBe(1);
    expect(await accionesDe(id)).toBe(1);
  });

  it('con la misma clave de idempotencia un reintento devuelve lo mismo sin otro movimiento', async () => {
    const id = await anticipoPorPagar();
    const clave = randomUUID();

    const primero = await pagar(pagador1, id, { claveDeIdempotencia: clave });
    const repetido = await pagar(pagador1, id, { claveDeIdempotencia: clave });

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    expect(repetido.estado).toBe(200);
    expect(repetido.cuerpo.descuento.movimientoId).toBe(primero.cuerpo.descuento.movimientoId);
    expect(await movimientosDe(id)).toBe(1);
  });

  it('pagar uno ya pagado, con otra clave, responde 409', async () => {
    const id = await anticipoPorPagar();
    await pagar(pagador1, id);

    const segundo = await pagar(pagador2, id, { claveDeIdempotencia: randomUUID() });

    expect(segundo.estado).toBe(409);
    expect(await movimientosDe(id)).toBe(1);
  });
});
