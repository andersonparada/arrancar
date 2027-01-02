/**
 * LC-DP-11, lo que quedaba pendiente según el contador: «Pago a proveedores» enlazado a Anticipos y pagos por aplicar,
 * la nota sin ligar que impide apagar «Compras ya pagadas» y la marca, que depende solo de la empresa.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { bien, ComprasConLoGuardado } from './soporte/escenario-de-compras-con-lo-guardado.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { conceptoDeSistema, conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { enlazarRol } from './soporte/escenario-de-hechos-api.js';

const NOTAS = '/api/bancos/notas';
const OPCION = '/api/configuracion/libro-de-compras.compras_pagadas.activas';
const entorno = usarEntornoApi();
const c = new ComprasConLoGuardado(entorno);
let cuentaBancariaId: string;
let conceptoId: string;
let anticipos: string;
let notaId: string;
let proveedoresAlEmpezar: Awaited<ReturnType<typeof c.saldo>>;

const cuentaContable = async (codigo: string, nombre: string) =>
  (
    await bien(
      c.g.dueno.post('/api/contabilidad/cuentas', {
        ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
        ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
      }),
    )
  ).id as string;

const apagar = () => entorno.soporte.put(OPCION, { nivel: 'empresa', valor: false, motivo: 'Prueba' });
const ficha = () => bien(c.g.dueno.get(`${NOTAS}/${notaId}`));
const ofrecidosEnElLibro = async () =>
  (await bien(c.g.dueno.get('/api/libro-de-compras/opciones-de-pago'))).movimientos;

beforeAll(async () => {
  await c.preparar('NotasSinLigar');
  await c.irA('2027-01-13');
  cuentaBancariaId = await crearCuentaBancaria(c.g.dueno, 'Principal', '5000.00');
  conceptoId = (await conceptoDeSistema(c.g.dueno, 'pago_a_proveedor')).id;
  anticipos = await cuentaContable('1.6', 'Anticipos');
  await enlazarRol(c.e, {
    rol: 'cuenta_bancaria',
    llave: cuentaBancariaId,
    cuentaId: await cuentaContable('1.7', 'Banco'),
  });
  await enlazarRol(c.e, { rol: 'concepto_bancario', llave: conceptoId, cuentaId: anticipos });
  await enlazarRol(c.e, { rol: 'pagos_por_aplicar', llave: null, cuentaId: anticipos });
  proveedoresAlEmpezar = await c.saldo('proveedores');
  notaId = (
    await bien(
      c.g.dueno.post(NOTAS, {
        ...{ cuentaBancariaId, tipo: 'debito', fecha: c.hoy, monto: '1120.00', conceptoId },
        ...{ referencia: 'TR-1', beneficiario: 'Agroservicio', observaciones: null },
      }),
    )
  ).id;
});

afterAll(() => {
  vi.useRealTimers();
});

describe('una nota «Pago a proveedores» sin ligar', () => {
  it('queda como anticipo, sin tocar Proveedores', async () => {
    expect(Number(await saldoDeLaCuenta(anticipos))).toBe(112_000);
    expect(await c.saldo('proveedores')).toEqual(proveedoresAlEmpezar);
  });

  it('impide apagar «Compras ya pagadas»', async () => {
    const respuesta = await apagar();

    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'notas_de_pago_sin_ligar',
      mensaje: expect.stringContaining('Hay 1 nota de débito'),
    });
  });

  it('con Cuentas por pagar encendido no se marca, no se puede marcar y el libro la sigue ofreciendo', async () => {
    const { cuentaId, empresaId } = c.g.cuenta;
    await bien(entorno.soporte.put(`/api/plataforma/cuentas/${cuentaId}/modulos/cuentas-por-pagar`));
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });

    expect(await ficha()).toMatchObject({ marcadaParaModulo: null, puedeMarcar: false });
    const marcada = await c.g.dueno.post(`${NOTAS}/${notaId}/marcar`, {});
    expect(marcada.cuerpo.error?.codigo, JSON.stringify(marcada.cuerpo)).toBe('nota_no_se_marca_con_compras_pagadas');
    const paraLigar = await bien(c.g.dueno.get('/api/cuentas-por-pagar/pagos/notas-para-ligar'));
    expect(JSON.stringify(paraLigar)).not.toContain(notaId);
    expect(await ofrecidosEnElLibro()).toContainEqual(expect.objectContaining({ id: notaId }));
  });

  it('ligada a su compra, Proveedores no cambia, el anticipo queda en cero y ya se puede apagar', async () => {
    await c.registrar({ pago: { situacion: 'pagada', forma: 'banco', movimientoBancarioId: notaId } });

    expect(await c.saldo('proveedores')).toEqual(proveedoresAlEmpezar);
    expect(Number(await saldoDeLaCuenta(anticipos))).toBe(0);
    expect((await apagar()).estado).toBe(204);
    const paraLigar = await bien(c.g.dueno.get('/api/cuentas-por-pagar/pagos/notas-para-ligar'));
    expect(JSON.stringify(paraLigar)).not.toContain(notaId);
  });

  it('marcada para Cuentas por pagar y sin aplicar, impide volver a encender la opción', async () => {
    const { id } = await bien(
      c.g.dueno.post(NOTAS, {
        ...{ cuentaBancariaId, tipo: 'debito', fecha: c.hoy, monto: '1120.00' },
        conceptoId: await conceptoGeneral(c.g.dueno),
        ...{ referencia: 'TR-2', beneficiario: 'Agroservicio', observaciones: null },
      }),
    );
    await bien(c.g.dueno.post(`${NOTAS}/${id}/marcar`, {}));

    const respuesta = await entorno.soporte.put(OPCION, { nivel: 'empresa', valor: true, motivo: 'Prueba' });

    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'cuentas_por_pagar_con_pendientes',
    });
  });
});
