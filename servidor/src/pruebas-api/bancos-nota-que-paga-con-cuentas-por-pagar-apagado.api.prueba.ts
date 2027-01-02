/**
 * LC-DP-11: con «Compras ya pagadas» encendida y Cuentas por pagar apagado, «Pago a proveedores» deja de marcar, pero la
 * nota que ya paga facturas de ese módulo sigue sin poderse cambiar: nadie podría revisar su pago.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { conceptoDeSistema } from './soporte/escenarios-de-bancos.js';

const NOTAS = '/api/bancos/notas';
const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let pagadora: string;
let libre: string;
let conceptoId: string;

const datosDeNota = (monto: string) => ({
  ...{ cuentaBancariaId: e.cuentaBancariaId, tipo: 'debito', fecha: HOY, monto },
  ...{ referencia: 'Débito del banco', beneficiario: 'Aseguradora Prueba', observaciones: null },
});

async function notaMarcada(monto: string): Promise<string> {
  const creada = await e.propietario().post(NOTAS, { ...datosDeNota(monto), marcarParaCuentasPorPagar: true });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id;
}

const ficha = async (id: string) => (await e.propietario().get(`${NOTAS}/${id}`)).cuerpo;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpapagadonota');
  const { proveedor, cargo } = await e.proveedorConCargo();
  pagadora = await notaMarcada('1120.00');
  const ligada = await e.propietario().post(`${RUTA_DE_PAGOS}/ligar`, {
    ...{ forma: 'nota_ligada', movimientoId: pagadora, proveedorId: proveedor.proveedorId },
    aplicaciones: [{ cargoId: cargo, monto: '1120.00' }],
  });
  expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
  const { cuentaId, empresaId } = e.mundo.escenario.cuenta;
  await entorno.soporte.delete(`/api/plataforma/cuentas/${cuentaId}/modulos/cuentas-por-pagar`);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const encendida = await entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
    ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
  });
  expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(204);
  conceptoId = (await conceptoDeSistema(e.propietario(), 'pago_a_proveedor')).id;
  libre = (await e.propietario().post(NOTAS, { ...datosDeNota('300.00'), conceptoId })).cuerpo.id;
});

describe('la nota que ya paga facturas de Cuentas por pagar, con el módulo apagado', () => {
  it('sigue marcada y no ofrece anularla, corregirla ni reclasificarla', async () => {
    expect(await ficha(pagadora)).toMatchObject({
      ...{ marcadaParaModulo: 'cuentas-por-pagar', puedeAnular: false },
      ...{ puedeCorregir: false, puedeReclasificar: false },
    });
  });

  it('no se anula ni se corrige', async () => {
    const anulada = await e.propietario().post(`${NOTAS}/${pagadora}/anular`, { motivo: 'Error', fecha: HOY });
    const corregida = await e.propietario().put(`${NOTAS}/${pagadora}`, { ...datosDeNota('900.00'), conceptoId });

    for (const respuesta of [anulada, corregida]) {
      expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('modulo_de_origen_inactivo');
    }
    expect(await ficha(pagadora)).toMatchObject({ monto: '1120.00', anuladoEn: null });
  });

  it('la que no pagó nada queda suelta y se anula', async () => {
    expect(await ficha(libre)).toMatchObject({ marcadaParaModulo: null, puedeAnular: true });

    const anulada = await e.propietario().post(`${NOTAS}/${libre}/anular`, { motivo: 'Error', fecha: HOY });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
  });
});
