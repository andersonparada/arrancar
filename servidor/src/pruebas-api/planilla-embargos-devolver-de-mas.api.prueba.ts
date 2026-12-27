/** PL-EMB-2b: corregir una orden ya aplicada y devolver lo retenido de más, con dos personas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { codigoDe, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const RESPALDO = { documentoDeRespaldo: 'Oficio 45-2026', motivo: 'El oficio siempre dijo sesenta' };
const LO_QUE_PIDE = { forma: 'cuota', cuota: '60.00', montoTotal: '100.00', ...RESPALDO };
const DE_MAS = { causa: 'sobre_lo_ordenado', ...RESPALDO };

let base: EmbargoRetenido;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Devolver de mas', { montoTotal: '100.00' });
});

const ruta = (parte: string) => `${RUTA_DE_DESCUENTOS}/${base.embargoId}/${parte}`;
const ficha = async () => (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`)).cuerpo;
const deMas = async () => (await base.cuenta.propietario.get(ruta('retenido-de-mas'))).cuerpo.lineas;
const deTodas = async () => (await base.cuenta.propietario.get('/api/planilla/embargos/retenido-de-mas')).cuerpo.lineas;

async function solicitudPendiente(tipo: string): Promise<string> {
  const bandeja = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
  const solicitudes = bandeja.cuerpo as Array<{ id: string; tipo: string; descuentoId: string }>;
  return solicitudes.find((una) => una.tipo === tipo && una.descuentoId === base.embargoId)!.id;
}

const resolver = (id: string, cuerpo: Record<string, unknown> = {}) =>
  base.autorizador.post(`${BANDEJA}/${id}/resolver`, { decision: 'autorizar', ...cuerpo });

const reintegrar = (monto: string) =>
  base.cuenta.propietario.post(ruta('reintegros'), { monto, motivo: RESPALDO.motivo });

describe('corregir lo que pide una orden aplicada', () => {
  it('no hay nada de más mientras la orden diga lo que se retuvo', async () => {
    expect(await deMas()).toEqual([]);
  });

  it('queda por autorizar, y autorizar pide haber revisado el oficio', async () => {
    const pedida = await base.cuenta.propietario.put(ruta('lo-que-pide'), LO_QUE_PIDE);
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(await ficha()).toMatchObject({ cuota: '100.00' });
    const id = await solicitudPendiente('corregir_lo_que_pide');

    expect(codigoDe(await resolver(id))).toBe('falta_revisar_el_documento');
    const autorizada = await resolver(id, { revisoElDocumento: true });

    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    expect(await ficha()).toMatchObject({ cuota: '60.00', estado: 'terminado' });
  });

  it('sin lo que dice el oficio de alimentos, un común no cambia de clase', async () => {
    const respuesta = await base.cuenta.propietario.put(ruta('clase'), RESPALDO);

    expect(codigoDe(respuesta)).toBe('cambio_de_la_orden_invalido');
  });
});

describe('devolver lo retenido de más', () => {
  let solicitud: string;

  it('lo mide el sistema, línea por línea', async () => {
    expect(await deMas()).toMatchObject([
      { causa: 'sobre_lo_ordenado', retenido: '100.00', correcto: '60.00', devolvible: '40.00', impedimento: null },
    ]);
    // La pantalla de lo retenido pide todas las órdenes de una vez y ve lo mismo.
    expect(await deTodas()).toEqual(await deMas());
  });

  it('se pide sin resolución y sin decir el monto', async () => {
    const pedida = await base.cuenta.propietario.post(ruta('devoluciones'), DE_MAS);

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    expect(pedida.cuerpo).toMatchObject({ tipo: 'devolver_de_mas', monto: '40.00', causa: 'sobre_lo_ordenado' });
    solicitud = pedida.cuerpo.id as string;
    expect(codigoDe(await base.cuenta.propietario.post(ruta('devoluciones'), DE_MAS))).toBe('solicitud_ya_pendiente');
  });

  it('la autoriza otra persona, con el documento revisado y sobre lo que vio', async () => {
    const vista = await base.autorizador.get(`${BANDEJA}/${solicitud}`);
    const huella = vista.cuerpo.loRevisado.huellaDeLoRevisado as string;
    const sinVer = await resolver(solicitud, { revisoElDocumento: true });
    const sinCasilla = await resolver(solicitud, { huellaDeLoRevisado: huella });
    const autorizada = await resolver(solicitud, { revisoElDocumento: true, huellaDeLoRevisado: huella });

    expect(sinVer.estado).toBe(422);
    expect(codigoDe(sinCasilla)).toBe('falta_revisar_el_documento');
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    const resumen = await base.cuenta.propietario.get(ruta('resoluciones'));
    expect(resumen.cuerpo).toMatchObject({ porReintegrar: '40.00', trabajaAqui: true });
  });

  it('sale completa, reabre la orden cubierta y anulada la vuelve a cerrar', async () => {
    expect(codigoDe(await reintegrar('30.00'))).toBe('devolucion_en_un_solo_pago');
    const devuelta = await reintegrar('40.00');
    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(await ficha()).toMatchObject({ estado: 'vigente', saldo: '40.00' });
    expect(await deMas()).toEqual([]);

    const anulada = await base.cuenta.propietario.post(ruta(`reintegros/${devuelta.cuerpo.id}/anular`), {
      motivo: RESPALDO.motivo,
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await ficha()).toMatchObject({ estado: 'terminado' });
  });
});
