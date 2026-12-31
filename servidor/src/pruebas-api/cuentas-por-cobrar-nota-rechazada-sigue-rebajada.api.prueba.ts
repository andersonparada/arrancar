/**
 * FEL-C18B: la rebaja que la SAT rechazó sigue descontada al cliente, así que cuenta para el tope y la segunda persona;
 * mientras se pide de nuevo no cabe otra nota ni devolución, y las retenciones de la factura vuelven completas.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { darPorEntregadas } from './ventas-anular-certificada.soporte.js';
import { certificadaDe, rechazarEnLaSat } from './ventas-con-aceptacion.soporte.js';
import {
  fijarRebajaSinAutorizacion,
  sinSegundaPersonaEnLasRebajas,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { conCertificador, usarDevolucionesCertificadas } from './ventas-devolver-certificada.escenario.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const certificadas = usarDevolucionesCertificadas(entorno);

let e: EscenarioConCertificador;

beforeAll(async () => {
  certificadas.motorNuevo();
  e = await certificadas.preparar('siguerebajada');
});

beforeEach(async () => {
  await darPorEntregadas();
  certificadas.motorNuevo();
  await sinSegundaPersonaEnLasRebajas(entorno, e.cuenta.empresaId);
});

const notasDe = (ventaId: string) => `${VENTAS}/${ventaId}/notas`;
const rechazadasDe = (ventaId: string) => `${VENTAS}/${ventaId}/notas-rechazadas`;

async function cuerpoDeNota(ventaId: string, clase: 'debito' | 'rebaja', monto: string) {
  const { conceptoSugeridoId } = (await e.cuenta.propietario.get(notasDe(ventaId))).cuerpo;
  const comun = { motivo: 'Precio mal cobrado', interes: false, conceptoDeIngresoId: conceptoSugeridoId };
  return { ...comun, clase, monto, claveDeIdempotencia: randomUUID() };
}

const pedirNota = async (ventaId: string, clase: 'debito' | 'rebaja', monto: string) =>
  e.cuenta.propietario.post(notasDe(ventaId), await cuerpoDeNota(ventaId, clase, monto));

/** Una venta de Q1,120.00 con una rebaja certificada que la SAT rechaza. */
async function conRebajaRechazada(monto: string) {
  const venta = await certificadas.aNit();
  const pedida = await pedirNota(venta.id, 'rebaja', monto);
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  await certificadas.trabajar();
  await rechazarEnLaSat(e, (await certificadaDe(pedida.cuerpo.id)).id);
  const [rechazada] = (await e.cuenta.propietario.get(rechazadasDe(venta.id))).cuerpo;
  return { ...venta, rechazadaId: rechazada.id as string };
}

const emitirOtra = (ventaId: string, rechazadaId: string) =>
  e.cuenta.propietario.post(`${rechazadasDe(ventaId)}/${rechazadaId}/emitir`, {});

describe('la rebaja rechazada que nadie ha resuelto', () => {
  it('no deja rebajar otra vez lo mismo', async () => {
    const venta = await conRebajaRechazada('1120.00');

    const otra = await pedirNota(venta.id, 'rebaja', '0.01');

    expect(otra.cuerpo.error?.codigo, JSON.stringify(otra.cuerpo)).toBe('rebaja_excede_la_factura');
  });

  it('suma para pedir la segunda persona', async () => {
    const venta = await conRebajaRechazada('80.00');
    await fijarRebajaSinAutorizacion(entorno, e.cuenta.empresaId, 100);

    const cuerpo = await cuerpoDeNota(venta.id, 'rebaja', '80.00');
    const revision = await e.cuenta.propietario.post(`${notasDe(venta.id)}/revisar`, cuerpo);

    expect(revision.cuerpo, JSON.stringify(revision.cuerpo)).toMatchObject({ pideSegundaPersona: true });
  });

  it('con la que la reemplaza en trámite no se pide otra nota ni se devuelve', async () => {
    const venta = await conRebajaRechazada('112.00');
    expect((await emitirOtra(venta.id, venta.rechazadaId)).estado).toBe(204);

    const otra = await pedirNota(venta.id, 'rebaja', '112.00');
    const pedido = certificadas.pedido(venta.lineaId, '1');
    const devuelta = await e.dueno.post(conCertificador(venta.id), pedido);

    expect(otra.cuerpo.error?.mensaje, JSON.stringify(otra.cuerpo)).toContain('esperando al certificador');
    expect(devuelta.cuerpo.error?.codigo, JSON.stringify(devuelta.cuerpo)).toBe('otra_nota_en_tramite');
  });

  it('con otra nota esperando al certificador no se emite el reemplazo', async () => {
    const venta = await conRebajaRechazada('112.00');
    expect((await pedirNota(venta.id, 'debito', '56.00')).estado).toBe(201);

    const emitida = await emitirOtra(venta.id, venta.rechazadaId);

    expect(emitida.cuerpo.error?.codigo, JSON.stringify(emitida.cuerpo)).toBe('no_se_puede_emitir_otra_nota');
  });
});

const retencionesDeLaFactura = (ventaId: string) =>
  comoPropietario<{ monto: string }>(
    `select r.monto::text as monto from libro_de_ventas.retenciones_recibidas r
       join cuentas_por_cobrar.certificaciones_fel c on c.documento_de_libro_id = r.documento_id
       join cuentas_por_cobrar.ventas v on v.certificacion_id = c.id
      where v.id = $1 and r.estado = 'vigente'`,
    [ventaId],
  );

// Va al final: el cliente queda como agente de retención.
describe('las retenciones de la factura', () => {
  it('bajan con la rebaja y vuelven completas cuando la SAT la rechaza', async () => {
    const [cliente] = await comoPropietario<{ terceroId: string }>(
      'select tercero_id as "terceroId" from terceros.clientes where id = $1',
      [e.clienteId],
    );
    await hacerAgenteElCliente({ cuenta: e.cuenta, terceroId: cliente!.terceroId }, { agenteDeRetencionIva: 'otro' });
    // Treinta de maíz (Q3,360.00) al fiado: pasa del mínimo desde el que se retiene IVA.
    const venta = await certificadas.vender({
      ...{ clienteId: e.clienteId, lineas: [{ productoId: e.maizId, cantidad: '30' }] },
      ...{ condicion: 'credito', pagos: [] },
    });
    const pedida = await pedirNota(venta.id, 'rebaja', '336.00');
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    await certificadas.trabajar();
    expect(await retencionesDeLaFactura(venta.id)).toEqual([{ monto: '48.60' }]);

    await rechazarEnLaSat(e, (await certificadaDe(pedida.cuerpo.id)).id);

    expect(await retencionesDeLaFactura(venta.id)).toEqual([{ monto: '54.00' }]);
  });
});
