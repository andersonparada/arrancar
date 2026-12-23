/**
 * CXC-1s con los reportes de CXC-7: una factura que entró a la cartera después de emitida cuenta desde su ingreso en los
 * tres reportes, también si se cobró o se retuvo con fecha anterior. Hasta entonces estaba en «Clientes sin auxiliar»:
 * contarla desde su emisión la sumaría dos veces y el estado de cuenta no cuadraría con el saldo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { porCobrar, RUTA, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const RETENCIONES = '/api/libro-de-ventas/retenciones';
const EMISION = haceDias(20);
const PAGO = haceDias(10);
const s = usarEscenarioSinAuxiliar('sinauxreportes');
const { propietario } = s;

const pedir = async (metodo: 'get' | 'post', ruta: string, cuerpo?: Record<string, unknown>) => {
  const respuesta = metodo === 'get' ? await propietario().get(ruta) : await propietario().post(ruta, cuerpo ?? {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

/** Anula la retención esperada de Q180, ingresa lo que vuelve a la bandeja y la informa de nuevo. */
async function informarDeNuevo(documentoId: string): Promise<string> {
  const [esperada] = await comoPropietario<{ id: string }>(
    `select id from libro_de_ventas.retenciones_recibidas where documento_id = $1 and estado = 'vigente'`,
    [documentoId],
  );
  await pedir('post', `${RETENCIONES}/${esperada!.id}/anular`, { motivo: 'Prueba' });
  await s.ingresar(documentoId);
  const datos = { documentoId, regla: 'iva_otro_agente', base: '10000.00', monto: '180.00' };
  return (await pedir('post', RETENCIONES, datos)).resultado.id;
}

/** Factura de Q11,200 emitida hace 20 días e ingresada hoy, con Q500 cobrados y Q180 retenidos hace 10 días. */
beforeAll(async () => {
  await s.preparar();
  await hacerAgenteElCliente(s.escenario(), { agenteDeRetencionIva: 'otro' });
  const lineas = [{ conceptoDeIngresoId: s.escenario().conceptoId, total: '11200.00' }];
  const id = await s.facturar('REP', [porCobrar('11020.00')], { lineas, fechaEmision: EMISION });
  await s.ingresar(id);
  const [cargo] = await s.enCartera(id);
  await s.cobrar(cargo.id, '500.00', { fecha: PAGO });
  const retencionId = await informarDeNuevo(id);
  await pedir('post', `${RUTA}/cobros`, {
    ...{ clienteId: s.escenario().clienteId, forma: 'solo_retenciones', fecha: PAGO },
    retenciones: [{ retencionId, cargoId: cargo.id }],
  });
});

const netosAl = async (corte: string) => {
  const reporte = (ruta: string) => pedir('get', `${RUTA}/reportes/${ruta}`);
  const { clienteId } = s.escenario();
  const estado = await reporte(`estado-de-cuenta?clienteId=${clienteId}&desde=${EMISION}&hasta=${corte}`);
  const saldos = await reporte(`saldos-por-cliente?corte=${corte}`);
  const antiguedad = await reporte(`antiguedad?corte=${corte}`);
  return {
    estado: Number(estado.saldoFinal),
    saldos: Number(saldos.totales.neto),
    antiguedad: Number(antiguedad.totales.total) - Number(antiguedad.totales.aFavor),
  };
};

describe('reportes de cartera de lo ingresado después de emitido', () => {
  it.each([
    ['tras la emisión todavía no está en la cartera', haceDias(15), 0],
    ['lo cobrado antes del ingreso es saldo a favor y la retención no cuenta', haceDias(1), -500],
    ['el día del ingreso entra con lo cobrado y lo retenido', HOY, 10520],
  ])('%s', async (_caso, corte, neto) => {
    expect(await netosAl(corte)).toEqual({ estado: neto, saldos: neto, antiguedad: neto });
  });
});
