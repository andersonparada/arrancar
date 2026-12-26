/**
 * PL-CHQ-b en Planilla: el pago en efectivo de un retiro anulado en otro mes obliga a deshacer el retiro con inverso, y
 * al cierre de cada mes Bancos cuadra con el Mayor con el efectivo en 0. Un anticipo entregado del retiro no deja anularlo.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { inversoDe } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { fotografiarCortes } from './soporte/saldos-por-corte.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  fijarTopeDeRetiros,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de retiros entre meses';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const MOTIVO = 'El retiro se hizo por error';
const EN_ENERO = '2026-01-15';
const EN_FEBRERO = '2026-02-10';
const MISMA_FECHA = '/api/configuracion/bancos.anulaciones.misma_fecha';

let c: ContabilidadDePlanilla;
let custodioId: string;
let cuentas: { cuentaBancariaId: string; banco: string; efectivo: string };
/** Semanas de enero de 2026: el retiro se reparte en enero y un pago no puede ser muy anterior a su planilla. */
let semana = -8;

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  c = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Retiros entre meses',
    usuario: 'retirosentremeses',
    ingreso: '2026-01-05',
  });
  const efectivo = await crearCuentaDeDetalle(c.cuenta.propietario, { codigo: '1.8', nombre: 'Efectivo de planilla' });
  await c.enlazar('efectivo_para_planilla', null, efectivo);
  cuentas = { cuentaBancariaId: c.cuentaBancariaId, banco: c.cuentas.banco, efectivo };
  await fijarTopeDeRetiros(entorno, c.cuenta.empresaId, 'sin_tope');
  for (const clave of ['planilla.anticipos.separacion_de_funciones', 'planilla.retiros.separacion_de_funciones']) {
    await fijarVariableDePlanilla(entorno, c.cuenta.empresaId, { clave, valor: 'avisar' });
  }
  custodioId = (await operadorDeLaCuenta(c.cuenta)).usuarioId;
});

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await c.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
};

const abrirRetiro = (forma: 'cheque' | 'nota_de_debito', monto: string) =>
  pedir(RUTA_DE_RETIROS, {
    forma,
    ...(forma === 'cheque' ? { chequeraId: c.chequeraId } : { cuentaBancariaId: c.cuentaBancariaId }),
    monto,
    custodioUsuarioId: custodioId,
    fecha: EN_ENERO,
    referencia: 'BOL-1',
  });

async function retiroRepartidoEnEnero(forma: 'cheque' | 'nota_de_debito') {
  const { reciboId, netoCentavos } = await planillaAprobada(c.cuenta, {
    escenario: c.escenario,
    semana: semana++,
    aprobador: c.aprobador,
  });
  const retiro = await abrirRetiro(forma, (netoCentavos / 100).toFixed(2));
  const pago = await pedir(`${RUTA_DE_RETIROS}/${retiro.id}/repartir`, { reciboIds: [reciboId], fecha: EN_ENERO });
  return { retiro, pagoId: pago.id as string, netoCentavos };
}

const anularPago = (pagoId: string, fecha: string) =>
  pedir(`${RUTA_DE_PAGOS}/${pagoId}/anular`, { motivo: MOTIVO, fecha });

const anularRetiro = (retiroId: string, fecha?: string) =>
  c.cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/anular`, { motivo: MOTIVO, ...(fecha && { fecha }) });

describe('el pago en efectivo se anuló en febrero', () => {
  it.each(['cheque', 'nota_de_debito'] as const)(
    'retiro con %s: las dos partidas se reversan en febrero',
    async (forma) => {
      const comprobar = await fotografiarCortes(cuentas);
      const { retiro, pagoId, netoCentavos } = await retiroRepartidoEnEnero(forma);
      await anularPago(pagoId, EN_FEBRERO);
      if (forma === 'nota_de_debito') {
        await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: c.cuenta.empresaId });
        await entorno.soporte.put(MISMA_FECHA, { nivel: 'empresa', valor: true, motivo: 'Prueba' });
      }

      const anulado = await anularRetiro(retiro.id, EN_FEBRERO);
      await entorno.soporte.delete(`${MISMA_FECHA}?nivel=empresa&motivo=Prueba`);

      expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
      expect((await inversoDe(retiro.movimientoId))?.fecha).toBe(EN_FEBRERO);
      const [enero, febrero] = await comprobar();
      expect(enero).toMatchObject({ bancos: -netoCentavos });
      expect(febrero).toMatchObject({ bancos: 0 });
    },
  );

  it('el retiro no admite una fecha anterior a la anulación del pago', async () => {
    const { retiro, pagoId } = await retiroRepartidoEnEnero('cheque');
    await anularPago(pagoId, EN_FEBRERO);

    const respuesta = await anularRetiro(retiro.id, EN_ENERO);

    expect(respuesta.cuerpo.error?.codigo).toBe('retiro_anulado_antes_que_sus_pagos');
    expect(await inversoDe(retiro.movimientoId)).toBeUndefined();
  });
});

describe('todo en el mismo mes', () => {
  it('el retiro con cheque se cancela como antes, sin inverso', async () => {
    const comprobar = await fotografiarCortes(cuentas);
    const { retiro, pagoId } = await retiroRepartidoEnEnero('cheque');
    await anularPago(pagoId, EN_ENERO);

    const anulado = await anularRetiro(retiro.id, HOY);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await inversoDe(retiro.movimientoId)).toBeUndefined();
    for (const corte of await comprobar()) expect(corte).toMatchObject({ bancos: 0, efectivo: 0 });
  });
});

describe('un anticipo entregado del retiro', () => {
  it('no deja anular el retiro ni después de condonarlo: el efectivo no vuelve y no hay partidas a medias', async () => {
    const retiro = await abrirRetiro('cheque', '500.00');
    const { descuento } = await pedir('/api/planilla/anticipos', {
      trabajadorId: c.escenario.trabajadorId,
      monto: '400.00',
    });
    await pedir(`${RUTA_DE_RETIROS}/${retiro.id}/anticipos`, { descuentoId: descuento.id });
    await pedir(`${RUTA_DE_RETIROS}/${retiro.id}/anticipos/${descuento.id}/entregar`, { constancia: 'firma' });
    await pedir(`/api/planilla/descuentos/${descuento.id}/anular`, {
      motivo: MOTIVO,
      causa: 'condonacion',
    });

    const respuesta = await anularRetiro(retiro.id);

    expect(respuesta.cuerpo.error?.codigo).toBe('retiro_con_pagos');
  });
});
