/**
 * PL-CHQ-b: la liquidación de un retiro reabierta en otro mes es un hecho encadenado más. Anular después el retiro lleva
 * inverso: si se cancelara en su mes, el efectivo para pagos quedaría negativo mientras la liquidación siga en el suyo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { unRetiro } from './soporte/cuentas-por-pagar-efectivo.js';
import { inversoDe } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { registrarRetiro, retiroConNota, retiroEnBase, RUTA_DE_RETIROS } from './soporte/cuentas-por-pagar-retiros.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, MODULOS_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { fotografiarCortes } from './soporte/saldos-por-corte.js';

const entorno = usarEntornoApi();
const EN_ENERO = '2026-01-15';
const AL_LIQUIDAR = '2026-01-20';
const EN_FEBRERO = '2026-02-10';

let e: EscenarioDePagos;
let cuentas: { cuentaBancariaId: string; banco: string; efectivo: string };

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({ entorno, usuario: 'reabiertoscxp', fiscal: {}, modulos: MODULOS_DE_HECHOS });
  const { escenario } = e.mundo;
  await fijarElInicioDeLaEmpresa(escenario.cuenta, '2026-01-01');
  await iniciarContabilidad(escenario);
  const detalle = (codigo: string, nombre: string, resultados = false) =>
    crearCuentaDeDetalle(e.propietario(), { codigo, nombre, resultados });
  cuentas = {
    cuentaBancariaId: e.cuentaBancariaId,
    banco: await detalle('1.4', 'Banco de pagos'),
    efectivo: await detalle('1.5', 'Efectivo para pagos'),
  };
  const perdidas = await detalle('2.2', 'Pérdidas no deducibles', true);
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: e.cuentaBancariaId, cuentaId: cuentas.banco });
  await enlazarRol(escenario, { rol: 'efectivo_para_pagos', llave: null, cuentaId: cuentas.efectivo });
  await enlazarRol(escenario, { rol: 'perdidas_no_deducibles', llave: null, cuentaId: perdidas });
});

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await e.propietario().post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
};

const DEVOLUCION_TOTAL = { devuelto: '500.00', faltante: '0.00' };
const FALTANTE_TOTAL = {
  devuelto: '0.00',
  faltante: '500.00',
  motivoDeFaltante: 'Se perdió',
  destinoDelFaltante: 'perdida',
};

async function retiroLiquidadoYReabierto(forma: 'cheque' | 'nota', liquidacion: object) {
  const retiro =
    forma === 'cheque'
      ? await unRetiro(e, '500.00', { fecha: EN_ENERO })
      : await registrarRetiro(e.propietario(), retiroConNota(e, '500.00', { fecha: EN_ENERO }));
  await pedir(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, { ...liquidacion, fecha: AL_LIQUIDAR });
  await pedir(`${RUTA_DE_RETIROS}/${retiro.id}/reabrir`, { motivo: 'Liquidado por error', fecha: EN_FEBRERO });
  return retiro;
}

const anular = (id: string, fecha?: string) =>
  e.propietario().post(`${RUTA_DE_RETIROS}/${id}/anular`, { motivo: 'Se sacó por error', ...(fecha && { fecha }) });

describe('la liquidación de enero se reabrió después', () => {
  it.each(['cheque', 'nota'] as const)('devolución total, retiro con %s: enero y febrero cuadran', async (forma) => {
    const comprobar = await fotografiarCortes(cuentas);
    const retiro = await retiroLiquidadoYReabierto(forma, DEVOLUCION_TOTAL);

    const anulado = await anular(retiro.id, EN_FEBRERO);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await inversoDe(retiro.movimiento.id))?.fecha).toBe(EN_FEBRERO);
    const [enero, febrero] = await comprobar();
    expect(enero).toMatchObject({ bancos: 0 });
    expect(febrero).toMatchObject({ bancos: 0 });
  });

  // Sin depósito, la reapertura lleva la fecha de hoy: el retiro no puede deshacerse antes.
  it.each(['cheque', 'nota'] as const)('faltante total, retiro con %s: se deshace hoy', async (forma) => {
    const comprobar = await fotografiarCortes(cuentas);
    const retiro = await retiroLiquidadoYReabierto(forma, FALTANTE_TOTAL);

    const temprana = await anular(retiro.id, EN_FEBRERO);
    expect(temprana.cuerpo.error?.codigo).toBe('retiro_anulado_antes_que_sus_pagos');

    const anulado = await anular(retiro.id);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await inversoDe(retiro.movimiento.id))?.fecha).toBe(HOY);
    expect(await retiroEnBase(retiro.id)).toMatchObject({ fecha_de_anulacion: HOY });
    const [enero, febrero] = await comprobar();
    expect(enero).toMatchObject({ bancos: -50_000 });
    expect(febrero).toMatchObject({ bancos: -50_000 });
  });
});
