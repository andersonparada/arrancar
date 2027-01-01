/**
 * «Me llegó» (ME-LLEGO §7, B3): lo ligado cuenta como de su factura: se devuelve con su nota de crédito y anular la
 * factura de un recibo deja el costo como estaba con la liga.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { bien, cuerpoDeLiga, EscenarioDeLigas, mal, RUTA_LIGAS } from './soporte/escenario-de-ligas.js';
import { lineaDeInventario, RUTA_DEVOLUCIONES } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let l: EscenarioDeLigas;

beforeAll(async () => {
  l = await EscenarioDeLigas.preparar(entorno, 'lecturas');
});

afterAll(async () => {
  expect(await cuadreDelKardex(l.base.cuenta.empresaId)).toEqual([]);
});

const DOCUMENTOS = '/api/libro-de-compras/documentos';

async function ligado(cambios: Record<string, unknown> = {}) {
  const llegada = await l.entrada();
  const documento = await l.factura(llegada.e, ['11200.00'], cambios);
  const datos = { movimientoId: llegada.movimientoId, cantidad: '40', motivo: 'Así vino' };
  const liga = await bien(l.ligar(cuerpoDeLiga(documento.documentoId, documento.lineaIds[0]!, datos)));
  return { ...llegada, documento, liga };
}

const desligar = (ligaId: string) => l.propietario.post(`${RUTA_LIGAS}/${ligaId}/anular`, { motivo: 'Era otra' });

describe('lo ligado es de su factura', () => {
  it('aparece entre lo que se puede devolver de la factura, por la cantidad ligada', async () => {
    const { movimientoId, documento } = await ligado();

    const recibido = await bien(
      l.propietario.get(`/api/inventarios/recepciones?documentoDeCompraId=${documento.documentoId}`),
    );

    expect(recibido).toMatchObject([
      { documentoDeCompraId: documento.documentoId, renglones: [{ movimientoId, cantidad: '40.0000' }] },
    ]);
  });

  it('se devuelve con la nota de crédito de esa factura, al costo que cobró, y entonces no se desliga', async () => {
    const { e, articuloId, movimientoId, documento, liga } = await ligado();
    const nota = await l.factura(e, ['1120.00'], {
      ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: documento.documentoId },
      lineas: [lineaDeInventario(e, '1120.00', { esInventario: false })],
    });

    await bien(
      l.propietario.post(RUTA_DEVOLUCIONES, {
        ...{ fecha: HOY, lineaId: nota.lineaIds[0] },
        renglones: [{ movimientoDeEntradaId: movimientoId, cantidad: '4' }],
      }),
    );

    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '36.0000', saldoValor: '9000.00' });
    await mal(desligar(liga.ligaId), 'liga_que_no_se_deshace');
  });

  it('anular la factura de un recibo ya ligado devuelve el costo del recibo, sin tocar la diferencia de la liga', async () => {
    const { e, articuloId, documento } = await ligado({
      ...{ tipo: 'recibo', serie: null, autorizacionFel: null },
      ...{ motivoFueraDelLibro: 'sin_fel', datosFiscalesDelProveedor: null },
    });
    const { documento: factura } = await bien(
      l.propietario.post(`${DOCUMENTOS}/${documento.documentoId}/factura?ensayo=false`, {
        ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero: '77', autorizacionFel: randomUUID() },
        ...{ nitEmisor: l.nitDe(e), fechaEmision: HOY, fechaRecepcion: HOY, total: '11200.00' },
        datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
      }),
    );
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });

    await bien(
      l.propietario.post(`${DOCUMENTOS}/${factura.id}/anular`, { causa: 'error_de_captura', motivo: 'Mal anotada' }),
    );

    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '11200.00' });
  });
});
