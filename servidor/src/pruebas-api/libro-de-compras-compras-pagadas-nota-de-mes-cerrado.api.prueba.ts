/**
 * VISTA-98-C: una nota «Pago a proveedores» de un mes contable cerrado y conciliado, sin compra, se puede pasar a
 * «Anticipo a proveedores»: así la empresa puede apagar «Compras ya pagadas».
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { conciliarElMovimiento } from './soporte/caja-chica-reposiciones.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { deMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import { bien, ComprasConLoGuardado } from './soporte/escenario-de-compras-con-lo-guardado.js';
import { enlazarRol } from './soporte/escenario-de-hechos-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoDeSistema, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const NOTAS = '/api/bancos/notas';
const entorno = usarEntornoApi();
const c = new ComprasConLoGuardado(entorno);
let notaId: string;
let deLaNota: string;
let deAnticipos: string;
let anticipoId: string;

const cuentaContable = async (codigo: string, nombre: string) =>
  (
    await bien(
      c.g.dueno.post('/api/contabilidad/cuentas', {
        ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
        ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
      }),
    )
  ).id as string;

const enlazar = (rol: string, llave: string, cuentaId: string) => enlazarRol(c.e, { rol, llave, cuentaId });

async function prepararLaNota() {
  const cuentaBancariaId = await crearCuentaBancaria(c.g.dueno, 'Principal', '5000.00');
  const conceptoId = (await conceptoDeSistema(c.g.dueno, 'pago_a_proveedor')).id;
  const conceptos = (await bien(c.g.dueno.get('/api/bancos/conceptos'))) as { id: string; nombre: string }[];
  anticipoId = conceptos.find(({ nombre }) => nombre === 'Anticipo a proveedores')!.id;
  deLaNota = await cuentaContable('1.6', 'Pagos por aplicar');
  deAnticipos = await cuentaContable('1.5', 'Anticipos');
  await enlazar('cuenta_bancaria', cuentaBancariaId, await cuentaContable('1.7', 'Banco'));
  await enlazar('concepto_bancario', conceptoId, deLaNota);
  await enlazar('concepto_bancario', anticipoId, deAnticipos);
  const nota = await bien(
    c.g.dueno.post(NOTAS, {
      ...{ cuentaBancariaId, tipo: 'debito', fecha: c.hoy, monto: '1120.00', conceptoId },
      ...{ referencia: 'TR-1', beneficiario: 'Agroservicio', observaciones: null },
    }),
  );
  notaId = nota.id;
}

beforeAll(async () => {
  await c.preparar('NotaDeMesCerrado');
  await c.irA('2027-01-13');
  await prepararLaNota();
  await conciliarElMovimiento(notaId);
  await c.irA('2027-02-10');
  const { huella } = await revisar(c.g.dueno, 1, 2027);
  await bien(c.g.dueno.post(`${deMes(1, 2027)}/cerrar`, { huella, motivo: 'Prueba' }));
});

afterAll(() => {
  vi.useRealTimers();
});

describe('la nota sin compra de un mes cerrado y conciliado', () => {
  it('se reclasifica a Anticipo a proveedores, con la partida en un mes abierto, y ya se puede apagar', async () => {
    await bien(c.g.dueno.post(`${NOTAS}/reclasificar`, { movimientoIds: [notaId], conceptoId: anticipoId }));

    expect(Number(await saldoDeLaCuenta(deLaNota))).toBe(0);
    expect(Number(await saldoDeLaCuenta(deAnticipos))).toBe(112_000);
    const enElMesCerrado = await consultar(
      `select 1 from contabilidad.lineas_de_partida l join contabilidad.partidas p on p.id = l.partida_id
        where l.cuenta_id = $1 and p.fecha <= '2027-01-31'`,
      [deAnticipos],
    );
    const apagada = await entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
      ...{ nivel: 'empresa', valor: false, motivo: 'Prueba' },
    });
    expect(enElMesCerrado).toEqual([]);
    expect(apagada.estado, JSON.stringify(apagada.cuerpo)).toBe(204);
  });
});
