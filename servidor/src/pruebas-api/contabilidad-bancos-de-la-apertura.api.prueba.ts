/**
 * CT-ORI-h3: una nota bancaria que la apertura traía. Corregirla asienta solo la diferencia, el mes intermedio la
 * explica, al armar otra vez esa partida se anula y eliminar la nota la quita por lo último que la apertura trajo. Las
 * pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  crearCuentaDeDetalle,
  diferenciasDeCadaMes,
  fijarElInicioDeLaEmpresa,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const INICIO = '2026-02-01';
let cuenta: CuentaDePrueba;
let propietario: ClienteApi;
// `crearCuentaBancaria` deja además un saldo inicial de Q1,000.00.
let cuentaBancariaId = '';
let conceptoId = '';
let notaId = '';
const cuentas = {} as Record<'banco' | 'concepto' | 'puente' | 'transitoria', string>;

const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

const nota = (tipo: 'credito' | 'debito', monto: string) => ({
  ...{ cuentaBancariaId, conceptoId, tipo, fecha: '2026-01-10', monto },
  ...{ referencia: 'Nota', beneficiario: null, observaciones: null },
});

async function prepararContabilidad(): Promise<void> {
  const inicio = { fecha: INICIO, caso: 'desde_la_carga', mascara: '9.9.99.99' };
  exigir(await propietario.put('/api/contabilidad/inicio', inicio));
  const mayor = { codigo: '1', nombre: 'Activo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' };
  exigir(await propietario.post('/api/contabilidad/cuentas', mayor), 201);
  const roles = {
    banco: ['cuenta_bancaria', cuentaBancariaId],
    concepto: ['concepto_bancario', conceptoId],
    puente: ['puente_de_apertura', null],
    transitoria: ['apertura_por_regularizar', null],
  } as const;
  for (const [indice, clave] of (Object.keys(roles) as (keyof typeof roles)[]).entries()) {
    cuentas[clave] = await crearCuentaDeDetalle(propietario, { codigo: `1.${indice + 1}`, nombre: clave });
    const [rol, llave] = roles[clave];
    exigir(await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId: cuentas[clave] }));
  }
}

const carga = async (accion: 'cerrar' | 'reabrir') =>
  exigir(
    await propietario.post(`/api/empresas/${cuenta.empresaId}/carga-inicial/${accion}`, {
      motivo: 'Armar la apertura',
    }),
  );

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    ...{ nombre: 'bancosapertura', usuario: 'propietariobancosapertura' },
    modulos: ['terceros', 'bancos', 'contabilidad'],
  });
  propietario = cuenta.propietario;
  await fijarElInicioDeLaEmpresa(cuenta, '2026-01-01');
  cuentaBancariaId = await crearCuentaBancaria(propietario, 'Cuenta de la apertura');
  conceptoId = await conceptoGeneral(propietario);
  exigir(await propietario.post('/api/bancos/notas', nota('credito', '1000.00')), 201);
  const debito = await propietario.post('/api/bancos/notas', nota('debito', '100.00'));
  exigir(debito, 201);
  notaId = debito.cuerpo.id as string;
  // Las notas quedan antes del inicio de la empresa sin ser de la carga, como lo ya registrado al iniciar la contabilidad.
  await comoPropietario('update empresas.cargas_iniciales set fecha_de_inicio = $2 where empresa_id = $1', [
    cuenta.empresaId,
    INICIO,
  ]);
  await prepararContabilidad();
  await carga('cerrar');
});

const saldos = async () => ({
  banco: await saldoDeLaCuenta(cuentas.banco),
  transitoria: await saldoDeLaCuenta(cuentas.transitoria),
});

describe('una nota bancaria que la apertura traía', () => {
  it('la apertura trae el banco como estaba', async () => {
    expect(await saldos()).toEqual({ banco: 190_000, transitoria: 0 });
  });

  it('corregirla asienta solo la diferencia', async () => {
    exigir(await propietario.put(`/api/bancos/notas/${notaId}`, nota('debito', '120.00')));

    expect(await saldos()).toEqual({ banco: 188_000, transitoria: 2_000 });
  });

  it('corregirla otra vez no cuenta la primera diferencia, tampoco en la explicación del mes intermedio', async () => {
    exigir(await propietario.put(`/api/bancos/notas/${notaId}`, nota('debito', '150.00')));

    expect(await saldos()).toEqual({ banco: 185_000, transitoria: 5_000 });
    const febrero = await propietario.post(`${deMes(2, 2026)}/revision`);
    const mensajes = (febrero.cuerpo.hallazgos as { mensaje: string }[]).map(({ mensaje }) => mensaje).join(' ');
    expect(mensajes).toContain('La explica lo anterior al inicio que se corrigió después');
    expect(mensajes).not.toContain('Falta explicar');
  });

  it('al armar otra vez la diferencia se anula y todo cuadra', async () => {
    await carga('reabrir');
    await carga('cerrar');

    expect(await saldos()).toEqual({ banco: 185_000, transitoria: 0 });
    expect(await diferenciasDeCadaMes(propietario, INICIO)).toEqual([]);
  });

  it('eliminarla devuelve al banco lo último que la apertura trajo', async () => {
    exigir(await propietario.delete(`/api/bancos/notas/${notaId}`, { motivo: 'Duplicada' }), 204);

    expect(await saldos()).toEqual({ banco: 200_000, transitoria: -15_000 });
  });
});

describe('una nota que pasó al inicio y se volvió a corregir', () => {
  const corregir = async (id: string, monto: string) =>
    exigir(await propietario.put(`/api/bancos/notas/${id}`, { ...nota('debito', monto), fecha: '2026-02-10' }));

  it('al armar otra vez no revive la primera corrección', async () => {
    const debito = await propietario.post('/api/bancos/notas', nota('debito', '100.00'));
    exigir(debito, 201);
    await carga('reabrir');
    await carga('cerrar');
    const conLaNota = await saldoDeLaCuenta(cuentas.banco);
    await corregir(debito.cuerpo.id as string, '100.00');
    await corregir(debito.cuerpo.id as string, '150.00');
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(conLaNota - 5_000);

    await carga('reabrir');
    await carga('cerrar');

    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(conLaNota - 5_000);
    expect(await diferenciasDeCadaMes(propietario, INICIO)).toEqual([]);
  });
});
