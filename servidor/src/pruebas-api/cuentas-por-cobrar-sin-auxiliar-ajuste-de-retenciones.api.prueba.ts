/**
 * CXC-1s, punto 8 (§24.10-L6): lo que entra a la cartera es lo que el cliente debe de verdad. Factura de Q11,200 con
 * retención esperada de Q180 y Q11,020 por cobrar, antes y después del ingreso.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { BANDEJA, porCobrar, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const RETENCIONES = '/api/libro-de-ventas/retenciones';
const s = usarEscenarioSinAuxiliar('sinauxajuste');
const { facturar, deLaBandeja, ingresar, propietario, registrar, notaSobre, neto } = s;

beforeAll(async () => {
  await s.preparar();
  await hacerAgenteElCliente(s.escenario(), { agenteDeRetencionIva: 'otro' });
});

const total = (monto: string) => ({ lineas: [{ conceptoDeIngresoId: s.escenario().conceptoId, total: monto }] });
const grande = (numero: string, liquidacion: unknown = [porCobrar('11020.00')]) =>
  facturar(numero, liquidacion, total('11200.00'));
const retencionDe = async (documentoId: string) =>
  (
    await comoPropietario<{ id: string }>(
      `select id from libro_de_ventas.retenciones_recibidas where documento_id = $1 and estado = 'vigente'`,
      [documentoId],
    )
  )[0]!.id;
const anularRetencion = async (documentoId: string) =>
  propietario().post(`${RETENCIONES}/${await retencionDe(documentoId)}/anular`, { motivo: 'Prueba' });
const ajustar = async (documentoId: string, monto: string) =>
  propietario().post(`${RETENCIONES}/${await retencionDe(documentoId)}/ajustar`, { monto, motivo: 'Prueba' });
const debe = async (documentoId: string) => (await deLaBandeja(documentoId)).map((p) => p.saldo);

/** Registra la nota con la cartera apagada (antes del ingreso) diciendo cómo se liquida. */
async function notaAntes(factura: string, monto: string, liquidacion: unknown) {
  await s.cartera(false);
  const respuesta = await registrar(`NA-${factura.slice(0, 8)}`, notaSobre(factura, monto, { liquidacion }));
  await s.cartera(true);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento.id as string;
}
const rebaja = (monto: string) => ({ clase: 'rebaja_por_cobrar_sin_cartera', monto });

const conConstancia = async (documentoId: string, numero: string) => {
  const respuesta = await propietario().post('/api/libro-de-ventas/constancias', {
    clienteId: s.escenario().clienteId,
    impuesto: 'iva',
    numero,
    fecha: HOY,
    total: '180.00',
    retencionIds: [await retencionDe(documentoId)],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
};

describe('antes del ingreso', () => {
  it('no retuvo y se anula la retención: debe Q11,200; una nota de Q1,120 la baja a Q162 y debe Q9,918', async () => {
    const sinRetener = await grande('A1');
    await anularRetencion(sinRetener);
    const conNota = await grande('A2');
    await notaAntes(conNota, '1120.00', [rebaja('1120.00')]);

    expect(await debe(sinRetener)).toEqual(['11200.00']);
    expect(await debe(conNota)).toEqual(['9918.00']);
  });

  it('nota por el total: sin constancia no debe nada; con constancia quedan además Q180 a favor', async () => {
    const sin = await grande('A3');
    await notaAntes(sin, '11200.00', [rebaja('11200.00')]);
    const con = await grande('A4');
    await conConstancia(con, 'K-A4');
    const nota = await notaAntes(con, '11200.00', [
      rebaja('11020.00'),
      { clase: 'saldo_a_favor_sin_cartera', monto: '180.00' },
    ]);

    expect(await debe(sin)).toEqual([]);
    expect(await debe(con)).toEqual([]);
    expect(await debe(nota)).toEqual(['180.00']);
  });
});

describe('después del ingreso', () => {
  it('anulada la retención vuelven Q180, que se ingresan: debe Q11,200', async () => {
    const id = await grande('D1');
    await ingresar(id);
    await anularRetencion(id);

    expect(await debe(id)).toEqual(['180.00']);
    await ingresar(id);
    expect(await neto(id)).toBe(11200);
  });

  it('con la nota debe Q9,918 entre cartera y bandeja; al anularla después de ingresar los Q18, se muestra −Q18', async () => {
    const id = await grande('D2');
    await ingresar(id);
    const nota = await registrar('ND2', notaSobre(id, '1120.00'));

    expect(nota.cuerpo.avisos).toContain('Quedan Q18.00 por ingresar en «Por cobrar sin cartera».');
    expect(await debe(id)).toEqual(['18.00']);
    await ingresar(id);
    expect(await neto(id)).toBe(9918);
    expect((await s.anular(nota.cuerpo.documento.id)).estado).toBe(200);
    expect(await deLaBandeja(id)).toEqual([
      expect.objectContaining({ saldo: '-18.00', impedimento: 'La cartera tiene Q18.00 de más de esta factura.' }),
    ]);
  });

  it('nota por el total: sin constancia Q0; con constancia quedan Q180 a favor', async () => {
    const sin = await grande('D3');
    await ingresar(sin);
    const notaSin = await registrar('ND3', notaSobre(sin, '11200.00'));
    await ingresar(sin);
    const con = await grande('D4');
    await ingresar(con);
    await conConstancia(con, 'K-D4');
    const notaCon = await registrar('ND4', notaSobre(con, '11200.00'));

    expect(await neto(sin, notaSin.cuerpo.documento.id)).toBe(0);
    expect(await neto(con, notaCon.cuerpo.documento.id)).toBe(-180);
  });

  it('bajar la retención avisa lo que queda por ingresar; subir una ya descontada al ingresar se rechaza', async () => {
    const id = await grande('D5');
    await ingresar(id);

    const baja = await ajustar(id, '162.00');
    const sube = await ajustar(id, '175.00');

    expect(baja.cuerpo.avisos).toContain('Quedan Q18.00 por ingresar en «Por cobrar sin cartera».');
    expect(sube.cuerpo.error.codigo, JSON.stringify(sube.cuerpo)).toBe('retencion_descontada_al_ingresar');
  });

  it('la factura de contado con la retención anulada sale por aclarar por Q180', async () => {
    const porAclarar = async () => (await propietario().get(`${BANDEJA}/por-aclarar`)).cuerpo.contadoConRetencion;
    const antes = await porAclarar();
    const id = await grande('D6', [{ clase: 'valores_por_depositar', monto: '11020.00' }]);

    await anularRetencion(id);

    const despues = await porAclarar();
    expect(despues.cantidad).toBe(antes.cantidad + 1);
    expect(Number(despues.monto) - Number(antes.monto)).toBe(180);
  });
});
