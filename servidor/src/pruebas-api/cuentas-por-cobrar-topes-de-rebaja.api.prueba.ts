/**
 * FEL-C12: lo que se rebaja de una factura, por rebajas y devoluciones, no pasa de ella. En pequeño contribuyente el
 * Libro no limita la nota de abono; en régimen general, la devolución se ensaya en el Libro antes de pedir la nota.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { darPorEntregadas } from './ventas-anular-certificada.soporte.js';
import { crearProducto } from './ventas-con-descarga.soporte.js';
import {
  FORMAS_CON_CERTIFICADOR,
  sinSegundaPersonaEnLasRebajas,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { tramiteDe } from './ventas-devolver-certificada.soporte.js';
import { conCertificador, usarDevolucionesCertificadas } from './ventas-devolver-certificada.escenario.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const certificadas = usarDevolucionesCertificadas(entorno);
const { pedido } = certificadas;

beforeEach(async () => {
  await darPorEntregadas();
  certificadas.motorNuevo();
});

let e: EscenarioConCertificador;

beforeAll(async () => {
  certificadas.motorNuevo();
  e = await certificadas.preparar('topesderebaja');
  await sinSegundaPersonaEnLasRebajas(entorno, e.cuenta.empresaId);
});

const notasDe = (ventaId: string) => `${VENTAS}/${ventaId}/notas`;

async function rebajar(ventaId: string, monto: string, lineaId?: string) {
  const { conceptoSugeridoId } = (await e.cuenta.propietario.get(notasDe(ventaId))).cuerpo;
  return e.cuenta.propietario.post(notasDe(ventaId), {
    ...{ clase: 'rebaja', monto, motivo: 'Precio mal cobrado', conceptoDeIngresoId: conceptoSugeridoId },
    ...{ lineaId, claveDeIdempotencia: randomUUID() },
  });
}

const notasPedidas = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ cuantas: number }>(
    'select count(*)::int as cuantas from cuentas_por_cobrar.notas_de_venta where venta_id = $1',
    [ventaId],
  );
  return fila!.cuantas;
};

// Va primero: la empresa deja el régimen general para las pruebas de pequeño contribuyente.
describe('régimen general, factura con gravado y exento', () => {
  /** Cinco de maíz (Q560.00, gravado) y un servicio exento de Q500.00. */
  async function venderMixta() {
    const concepto = await e.cuenta.propietario.get('/api/libro-de-ventas/conceptos-de-ingreso');
    const exentoId = await crearProducto(e as never, {
      ...{ tipo: 'servicio', precio: '500.00', claseFiscal: 'exenta', escenarioDeExencion: 9 },
      conceptoDeIngresoId: concepto.cuerpo.elementos?.[0]?.id ?? concepto.cuerpo[0].id,
    });
    const venta = await certificadas.vender({
      clienteId: e.clienteId,
      lineas: [
        { productoId: e.maizId, cantidad: '5' },
        { productoId: exentoId, cantidad: '1' },
      ],
      pagos: [{ medioId: e.medios.efectivo, monto: '1060.00' }],
    });
    const lineas = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.lineas_de_venta where venta_id = $1 and producto_id = $2',
      [venta.id, exentoId],
    );
    return { ...venta, lineaExentaId: lineas[0]!.id };
  }

  it('la rebaja no pasa de lo que queda de las líneas que corrige, aunque la factura dé para más', async () => {
    const venta = await venderMixta();

    const demas = await rebajar(venta.id, '500.01', venta.lineaExentaId);
    expect(demas.cuerpo.error, JSON.stringify(demas.cuerpo)).toMatchObject({ codigo: 'rebaja_excede_la_factura' });
    expect(demas.cuerpo.error.mensaje).toContain('exentas');

    expect((await rebajar(venta.id, '400.00', venta.lineaExentaId)).estado).toBe(201);
    await certificadas.trabajar();
    expect((await rebajar(venta.id, '100.01', venta.lineaExentaId)).cuerpo.error.codigo).toBe(
      'rebaja_excede_la_factura',
    );
    expect((await rebajar(venta.id, '100.00', venta.lineaExentaId)).estado).toBe(201);
    expect(await notasPedidas(venta.id)).toBe(2);
  });

  it('la devolución que el Libro no admitiría por IVA no se pide al certificador', async () => {
    const venta = await venderMixta();
    const rebajada = await rebajar(venta.id, '112.00', venta.lineaId);
    expect(rebajada.estado, JSON.stringify(rebajada.cuerpo)).toBe(201);
    await certificadas.trabajar();

    const devuelta = await certificadas.devolver(venta.id, pedido(venta.lineaId, '5'));

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(devuelta.cuerpo.error.codigo).toBe('nota_excede_la_factura');
    expect(await tramiteDe(venta.id)).toBeNull();
  });
});

describe('pequeño contribuyente (nota de abono)', () => {
  let formaId: string;

  beforeAll(async () => {
    await configurarEmpresa(e.cuenta, { regimenIva: 'pequeno_contribuyente', agenteDeRetencionIva: 'ninguno' });
    const forma = await e.cuenta.propietario.post(FORMAS_CON_CERTIFICADOR, {
      ...{ nombre: 'Factura pequeña', tipoDte: 'FPEQ', admiteCredito: true },
      ...{ conexionId: e.conexionId, localidadId: e.localidadId },
    });
    expect(forma.estado, JSON.stringify(forma.cuerpo)).toBe(201);
    formaId = forma.cuerpo.id;
  });

  /** Tres de maíz: Q336.00. */
  const vender = () =>
    certificadas.vender({
      ...{ clienteId: e.clienteId, formaId, lineas: [{ productoId: e.maizId, cantidad: '3' }] },
      pagos: [{ medioId: e.medios.efectivo, monto: '336.00' }],
    });

  it('una rebaja mayor que la factura no se pide, ni dos que juntas la pasan', async () => {
    const venta = await vender();
    expect((await rebajar(venta.id, '3360.00')).cuerpo.error.codigo).toBe('rebaja_excede_la_factura');
    expect(await notasPedidas(venta.id)).toBe(0);

    const primera = await rebajar(venta.id, '200.00');
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    await certificadas.trabajar();

    expect((await rebajar(venta.id, '136.01')).cuerpo.error.codigo).toBe('rebaja_excede_la_factura');
    expect((await rebajar(venta.id, '136.00')).estado).toBe(201);
  });

  it('después de una devolución solo se rebaja lo que queda', async () => {
    const venta = await vender();
    const devuelta = await certificadas.devolver(venta.id, pedido(venta.lineaId, '2'));
    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBeLessThan(300);
    await certificadas.trabajar();

    expect((await rebajar(venta.id, '112.01')).cuerpo.error.codigo).toBe('rebaja_excede_la_factura');
    expect((await rebajar(venta.id, '112.00')).estado).toBe(201);
  });

  it('después de una rebaja tampoco se devuelve más de lo que queda, aunque la venta esté al fiado', async () => {
    const venta = await certificadas.vender({
      ...{ clienteId: e.clienteId, formaId, condicion: 'credito', pagos: [] },
      lineas: [{ productoId: e.maizId, cantidad: '3' }],
    });
    expect((await rebajar(venta.id, '200.00')).estado).toBe(201);
    await certificadas.trabajar();

    const devuelta = await e.dueno.post(conCertificador(venta.id), pedido(venta.lineaId, '3', { destino: 'a_favor' }));

    expect(devuelta.cuerpo.error.codigo).toBe('devolucion_mayor_que_lo_pagado');
    expect(await tramiteDe(venta.id)).toBeNull();
  });
});
