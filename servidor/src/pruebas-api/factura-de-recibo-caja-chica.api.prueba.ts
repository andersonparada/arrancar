/**
 * FAC-LLEGA con Caja chica: la factura toma el destino del recibo pero no se le manda, así que anularla no le pide a
 * Caja chica un comprobante que no tiene.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, NIT_DEL_PROVEEDOR, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'facllegacaja');
});

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

describe('la factura de un recibo de Caja chica', () => {
  it('se anula, y el recibo vuelve a admitir su factura', async () => {
    const { documentoId } = await e.registrarEnElLibro({
      ...{ tipo: 'recibo', serie: null, numero: 'R-1', autorizacionFel: null },
      ...{ motivoFueraDelLibro: 'sin_fel', datosFiscalesDelProveedor: null },
    });
    const factura = {
      ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero: 'F-1', autorizacionFel: randomUUID() },
      ...{ nitEmisor: NIT_DEL_PROVEEDOR, fechaEmision: HOY, fechaRecepcion: HOY, total: '1120.00' },
      datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
    };
    await bien(e.propietario().post(`${RUTA_DOCUMENTOS}/${documentoId}/factura?ensayo=false`, factura));
    const { facturaDelRecibo } = await bien(e.propietario().get(`${RUTA_DOCUMENTOS}/${documentoId}`));

    await bien(
      e.propietario().post(`${RUTA_DOCUMENTOS}/${facturaDelRecibo.id}/anular`, {
        causa: 'error_de_captura',
        motivo: 'Mal anotada',
      }),
    );

    const recibo = await bien(e.propietario().get(`${RUTA_DOCUMENTOS}/${documentoId}`));
    expect(recibo).toMatchObject({ puedeAnotarFactura: true, facturaDelRecibo: null });
  });
});
