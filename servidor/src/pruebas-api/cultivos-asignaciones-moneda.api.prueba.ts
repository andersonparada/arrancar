/**
 * Asignaciones de costos (CU-5) con una cuenta bancaria en dólares: el costo, el tope y la bandeja van en quetzales
 * (`montoEnQuetzales`), no en la moneda de la cuenta.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  RUTA_POR_ASIGNAR,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';

const entorno = usarEntornoApi();
const HOY = new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' });
const MOTIVO = 'Prueba de asignaciones en dólares';
let e: EscenarioDeAsignaciones;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'asigusd', ['bancos', 'multimoneda']);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha: HOY,
    referencia: '7.5',
    motivo: MOTIVO,
  });
  expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await comoPropietario('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
});

/** Una cuenta en dólares con USD 1,000.00 de entrada y un débito de USD 1,000.00; devuelve el id del débito. */
async function debitoEnDolares(): Promise<string> {
  const p = propietarioDe(e);
  const banco = await p.post('/api/bancos/bancos', { nombre: 'Banco USD', observaciones: null, activo: true });
  const cuenta = await p.post('/api/bancos/cuentas-bancarias', {
    nombre: 'Cuenta USD',
    bancoId: banco.cuerpo.id as string,
    numero: 'usd-1',
    tipo: 'monetaria',
    moneda: 'USD',
    observaciones: null,
    activo: true,
  });
  expect(cuenta.estado, JSON.stringify(cuenta.cuerpo)).toBe(201);
  const nota = (tipo: string) =>
    p.post('/api/bancos/notas', {
      cuentaBancariaId: cuenta.cuerpo.id,
      tipo,
      fecha: HOY,
      monto: '1000.00',
      referencia: 'Flete',
      beneficiario: null,
      observaciones: null,
      conceptoId: e.conceptoBancarioId,
    });
  expect((await nota('credito')).estado).toBe(201);
  const debito = await nota('debito');
  expect(debito.estado, JSON.stringify(debito.cuerpo)).toBe(201);
  return debito.cuerpo.id as string;
}

describe('asignar un movimiento de una cuenta en dólares', () => {
  it('la bandeja y el tope van en quetzales: USD 1,000 a 7.5 son Q7,500', async () => {
    const cicloId = await nuevoCicloDe(e);
    const movimientoId = await debitoEnDolares();

    const bandeja = (await propietarioDe(e).get(RUTA_POR_ASIGNAR)).cuerpo;
    const fila = bandeja.movimientos.find((m: { movimientoId: string }) => m.movimientoId === movimientoId);
    expect(fila).toMatchObject({ monto: '7500.00', porAsignar: '7500.00' });

    const creada = await propietarioDe(e).post(
      RUTA,
      cuerpoDeAsignacion(e, { origen: 'movimiento_bancario', origenId: movimientoId, cicloId, monto: '7500' }),
    );
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  });
});
