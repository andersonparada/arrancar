/**
 * FEL-C12: nota de débito y rebaja de una venta que certificó el certificador. Nada se mueve hasta que la nota sale; el
 * interés por mora queda ligado a su nota; la venta de control no nota nada.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { conFactura, REGISTRAR_CON_FACTURA, type EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { crearProducto, existenciaDe } from './ventas-con-descarga.soporte.js';
import { venderCertificada, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { notasDe, usarNotasDeVentaCertificada } from './ventas-notas-de-venta.soporte.js';
import { anular, deCien, vender as venderDeControl } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const notas = usarNotasDeVentaCertificada(entorno);
const { dueno, venderANit, contexto, nota, rastroDeNotas } = notas;
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await notas.preparar('notasdeventa');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = notas.motorNuevo();
});

describe('nota de débito', () => {
  it('caso E: se revisa, se pide y solo al certificarse anota libro y cartera, sin tocar inventario', async () => {
    const venta = await venderANit();
    const existencia = await existenciaDe(e.articuloId);
    expect(await contexto(venta.id)).toMatchObject({ puedeCrear: true, tipoDeRebaja: 'NCRE', interesPendiente: null });
    const cuerpo = await nota(venta.id);

    const revision = await dueno().post(`${notasDe(venta.id)}/revisar`, cuerpo);
    expect(revision.cuerpo, JSON.stringify(revision.cuerpo)).toMatchObject({
      ...{ tipoDte: 'NDEB', total: '56.00', iva: '6.00' },
    });
    expect(await rastroDeNotas(venta.id)).toEqual([]);

    const pedida = await dueno().post(notasDe(venta.id), cuerpo);
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    expect(await rastroDeNotas(venta.id)).toMatchObject([{ estado: 'en_tramite', tipo: null }]);
    const otra = { ...cuerpo, claveDeIdempotencia: randomUUID() };
    expect((await dueno().post(notasDe(venta.id), otra)).cuerpo.error.codigo).toBe('nota_de_venta_no_admitida');
    const ficha = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaElectronica;
    expect(ficha.acciones.anular).toBe(false);
    expect(ficha.puedeDevolver).toBeUndefined();
    const anulacion = await anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true } } });
    expect(anulacion.cuerpo.error.codigo).toBe('nota_en_tramite');

    await trabajar(motor);

    expect(motor.fallos).toEqual([]);
    expect(await rastroDeNotas(venta.id)).toMatchObject([
      {
        ...{ estado: 'hecha', origen: 'nota_de_venta', tipo_dte: 'NDEB', tipo: 'nota_de_debito' },
        ...{ total: '56.00', iva: '6.00', en_cartera: 'cargo' },
      },
    ]);
    expect(await existenciaDe(e.articuloId)).toBe(existencia);
    const [hecha] = (await contexto(venta.id)).notas;
    expect(hecha).toMatchObject({ estado: 'hecha', monto: '56.00', tieneXml: true });
    expect((await dueno().get(`${notasDe(venta.id)}/${hecha.id}/xml`)).estado).toBe(200);
  });

  it('rechazada no cambia nada y se puede pedir otra vez', async () => {
    const venta = await venderANit();
    const cuerpo = await nota(venta.id);
    expect((await dueno().post(notasDe(venta.id), cuerpo)).estado).toBe(201);
    motor.certificador.emitir = async () => ({
      resultado: 'rechazado',
      ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
    });

    await trabajar(motor);

    expect((await contexto(venta.id)).notas).toMatchObject([{ estado: 'rechazada', rechazo: 'La SAT no la admite.' }]);
    expect(await rastroDeNotas(venta.id)).toMatchObject([{ tipo: null, en_cartera: null }]);
    motor = notas.motorNuevo();
    const otraVez = { ...cuerpo, claveDeIdempotencia: randomUUID() };
    expect((await dueno().post(notasDe(venta.id), otraVez)).estado).toBe(201);
    await trabajar(motor);
    expect((await contexto(venta.id)).notas[0]).toMatchObject({ estado: 'hecha' });
  });
});

describe('nota rechazada que no se repite', () => {
  async function rechazada() {
    const venta = await venderANit();
    const pedida = await dueno().post(notasDe(venta.id), await nota(venta.id));
    motor.certificador.emitir = async () => ({
      resultado: 'rechazado',
      ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
    });
    await trabajar(motor);
    return { venta, notaId: pedida.cuerpo.id as string };
  }
  const atendidas = (ventaId: string) =>
    contexto(ventaId).then(({ notas: lista }) => lista.map((una: { descartable: boolean }) => una.descartable));

  it('«No la voy a repetir» la saca de lo pendiente, con motivo y una sola vez', async () => {
    const { venta, notaId } = await rechazada();
    const descartar = () => dueno().post(`${notasDe(venta.id)}/${notaId}/descartar`, { motivo: 'Ya no se cobra' });
    expect(await atendidas(venta.id)).toEqual([true]);

    expect((await descartar()).estado).toBe(204);

    expect(await atendidas(venta.id)).toEqual([false]);
    expect((await descartar()).cuerpo.error.codigo).toBe('no_hay_rechazo_que_descartar');
  });

  it('al anular la venta también se cierra', async () => {
    const { venta } = await rechazada();

    const anulacion = await anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true } } });

    expect(anulacion.estado, JSON.stringify(anulacion.cuerpo)).toBe(200);
    expect(await atendidas(venta.id)).toEqual([false]);
  });
});

describe('repetir el envío', () => {
  it('con la misma clave devuelve la misma nota, también ya certificada; con otro contenido la rechaza', async () => {
    const venta = await venderANit();
    const cuerpo = await nota(venta.id);
    const primera = await dueno().post(notasDe(venta.id), cuerpo);
    expect(primera.cuerpo).toMatchObject({ repetida: false });
    const repetida = { id: primera.cuerpo.id, repetida: true };
    expect((await dueno().post(notasDe(venta.id), cuerpo)).cuerpo).toMatchObject(repetida);
    await trabajar(motor);

    expect((await dueno().post(notasDe(venta.id), cuerpo)).cuerpo).toMatchObject(repetida);
    const distinta = await dueno().post(notasDe(venta.id), { ...cuerpo, monto: '57.00' });
    expect(distinta.cuerpo.error.codigo).toBe('clave_de_idempotencia_reutilizada');
    expect(await rastroDeNotas(venta.id)).toHaveLength(1);
    expect((await dueno().post(notasDe(venta.id), { ...cuerpo, claveDeIdempotencia: undefined })).estado).toBe(400);
  });
});

describe('factura con gravado y exento (caso I)', () => {
  it('pide la línea que corrige y hereda su IVA', async () => {
    const { conceptoSugeridoId } = await contexto((await venderANit()).id);
    const exentoId = await crearProducto(e as never, {
      ...{
        tipo: 'servicio',
        precio: '200.00',
        claseFiscal: 'exenta',
        escenarioDeExencion: 9,
        conceptoDeIngresoId: conceptoSugeridoId,
      },
    });
    const respuesta = await venderCertificada(e, {
      clienteId: e.clienteId,
      lineas: [
        { productoId: e.maizId, cantidad: '1' },
        { productoId: exentoId, cantidad: '1' },
      ],
      pagos: [{ medioId: e.medios.efectivo, monto: '312.00' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    await trabajar(motor);
    const { id } = respuesta.cuerpo;

    const { lineasPorElegir } = await contexto(id);
    expect(lineasPorElegir).toHaveLength(2);
    const lineaCon = (texto: string) => lineasPorElegir.find((l: { nombre: string }) => l.nombre.includes(texto)).id;
    const cuerpo = await nota(id, { clase: 'rebaja' });
    const sinLinea = await dueno().post(`${notasDe(id)}/revisar`, cuerpo);
    expect(sinLinea.cuerpo.error.codigo).toBe('elija_la_linea_que_corrige');
    const revisar = (texto: string) => dueno().post(`${notasDe(id)}/revisar`, { ...cuerpo, lineaId: lineaCon(texto) });
    expect((await revisar('(exenta')).cuerpo).toMatchObject({ total: '56.00', iva: '0.00' });
    expect((await revisar('(gravada')).cuerpo).toMatchObject({ total: '56.00', iva: '6.00' });

    expect((await dueno().post(notasDe(id), { ...cuerpo, lineaId: lineaCon('(exenta') })).estado).toBe(201);
    await trabajar(motor);
    expect(motor.fallos).toEqual([]);
    expect(await rastroDeNotas(id)).toMatchObject([{ estado: 'hecha', total: '56.00', iva: '0.00' }]);
  });
});

describe('rebaja sin devolver', () => {
  it('pide la nota de crédito, abona y deja a favor lo ya cobrado; no pasa de la factura', async () => {
    const venta = await venderANit();
    const excedida = await dueno().post(notasDe(venta.id), await nota(venta.id, { clase: 'rebaja', monto: '2000' }));
    expect(excedida.estado).toBeGreaterThanOrEqual(400);
    expect(await rastroDeNotas(venta.id)).toEqual([]);

    const pedida = await dueno().post(notasDe(venta.id), await nota(venta.id, { clase: 'rebaja', monto: '112.00' }));
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    await trabajar(motor);

    expect(await rastroDeNotas(venta.id)).toMatchObject([
      { tipo_dte: 'NCRE', tipo: 'nota_de_credito', total: '112.00', iva: '12.00', en_cartera: 'abono' },
    ]);
  });

  it('pide permiso, motivo y ficha de cliente', async () => {
    const venta = await venderANit();
    const cuerpo = await nota(venta.id);
    const soloVer = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Luis', apellidos: 'Lector' },
      permisos: ['cuentas-por-cobrar.ventas.ver', 'cuentas-por-cobrar.cajas.ver-todas'],
    });
    expect((await soloVer.post(notasDe(venta.id), cuerpo)).estado).toBe(403);
    expect((await dueno().post(notasDe(venta.id), { ...cuerpo, motivo: 'x' })).estado).toBe(400);
    const interesEnRebaja = { ...cuerpo, clase: 'rebaja', interes: true };
    expect((await dueno().post(notasDe(venta.id), interesEnRebaja)).cuerpo.error.codigo).toBe(
      'interes_no_va_en_la_nota',
    );

    const sinFicha = (await venderCertificada(e)).cuerpo;
    await trabajar(motor);
    expect((await contexto(sinFicha.id)).puedeCrear).toBe(false);
    expect((await dueno().post(notasDe(sinFicha.id), cuerpo)).cuerpo.error.codigo).toBe('nota_de_venta_no_admitida');
  });
});

describe('sin factura del certificador no cambia nada', () => {
  it('la venta de control no tiene notas ni factura electrónica', async () => {
    const { id } = await venderDeControl(e, deCien(e, '100.00', { motivoDeControl: 'contingencia' }));

    expect((await dueno().get(notasDe(id))).estado).toBe(404);
    expect((await dueno().get(`${VENTAS}/${id}`)).cuerpo.facturaElectronica).toBeFalsy();
  });

  it('la venta facturada por el portal tampoco, aunque haya certificador', async () => {
    const datos = { ...e, productoId: e.maizId } as unknown as EscenarioConFactura;
    const venta = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(datos, { serie: 'POR' }));
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const { id } = venta.cuerpo;

    expect((await dueno().get(notasDe(id))).estado).toBe(404);
    expect((await dueno().post(`${notasDe(id)}/revisar`, await nota((await venderANit()).id))).estado).toBe(404);
  });
});
