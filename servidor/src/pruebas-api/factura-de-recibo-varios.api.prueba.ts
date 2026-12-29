/**
 * FAC-LLEGA: una factura por varios recibos del proveedor, con su redondeo de centavos, y el aviso del mes de los
 * recibos que siguen sin factura.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararAgroservicio, type EscenarioDeAgroservicio } from './soporte/escenario-de-agroservicio.js';

const entorno = usarEntornoApi();
let a: EscenarioDeAgroservicio;

beforeAll(async () => {
  a = await prepararAgroservicio(entorno);
});

afterAll(() => {
  vi.useRealTimers();
});

const DOCUMENTOS = '/api/libro-de-compras/documentos';

const factura = (total: string, otrosRecibos: string[]) => ({
  ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero: 'F-V10', autorizacionFel: randomUUID() },
  ...{ nitEmisor: nitValido('7700010'), fechaEmision: '2026-12-10', fechaRecepcion: '2026-12-15', total },
  datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
  otrosRecibos,
});

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

const avisosDelMes = async () => {
  const { revision } = await a.consultar('/api/libro-de-compras/periodos/2026-12');
  return revision.filter(({ codigo }: { codigo: string }) => codigo === 'recibos_de_proveedores_sin_nit');
};

describe('el proveedor da una sola factura por tres recibos', () => {
  it('entra una vez al libro, no cambia lo que se debe y al anularla libera los tres', async () => {
    const primero = await a.anotarRecibo('R-A-10', '560.00');
    const segundo = await a.otroRecibo(primero, 'R-B-10', '336.00');
    const tercero = await a.otroRecibo(primero, 'R-C-10', '224.00');
    const ajeno = await a.anotarRecibo('R-A-11', '100.00');
    const antes = await a.saldos();
    await a.viajar('2026-12-15');
    // Estos proveedores no tienen NIT en su ficha: el aviso es el de los que no lo tienen.
    expect(await avisosDelMes()).toEqual([expect.objectContaining({ cantidad: 4 })]);

    const anotar = (datos: object, ensayo = false) =>
      a.propietario.post(`${DOCUMENTOS}/${primero.libroId}/factura?ensayo=${ensayo}`, datos);
    const otros = [segundo.libroId, tercero.libroId];
    const mezclada = await anotar(factura('1220.00', [...otros, ajeno.libroId]), true);
    expect(mezclada.cuerpo.error.codigo).toBe('recibos_no_juntables');
    const lejana = await anotar(factura('1121.01', otros), true);
    expect(lejana.cuerpo.error.codigo).toBe('total_distinto_del_recibo');

    const { documento } = await bien(anotar(factura('1120.05', otros)));

    expect(documento).toMatchObject({ totales: { total: '1120.05', iva: '120.01' }, muestraEnReportesSat: true });
    expect((await a.cambioDesde(antes)).proveedores).toBeUndefined();
    expect(await a.documento(segundo)).toMatchObject({ total: '336.00' });
    const cargo = await a.documento(tercero);
    expect(await a.consultar(`/api/cuentas-por-pagar/documentos/${cargo.id}`)).toMatchObject({
      facturaDelRecibo: 'A-F-V10',
    });
    const ficha = await a.consultar(`${DOCUMENTOS}/${documento.id}`);
    expect(ficha.recibosRespaldados).toHaveLength(3);
    const pendientes = (await a.consultar(`${DOCUMENTOS}?sinFactura=true`)).elementos;
    expect(pendientes.map(({ id }: { id: string }) => id)).toEqual([ajeno.libroId]);

    await bien(a.propietario.post(`${DOCUMENTOS}/${documento.id}/anular`, { causa: 'error_de_captura', motivo: 'No' }));

    expect(await a.cambioDesde(antes)).toEqual({});
    expect((await a.consultar(`${DOCUMENTOS}?sinFactura=true`)).elementos).toHaveLength(4);
    expect(await a.hechosConError()).toEqual([]);
  });
});
