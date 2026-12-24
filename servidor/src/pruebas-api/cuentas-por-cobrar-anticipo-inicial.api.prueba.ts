/**
 * CXC-6d C: el saldo a favor inicial dice si es un anticipo. El de un servicio lleva su fecha pactada, sale en el
 * reporte de anticipos con servicio vencido sin factura y conserva sus datos al corregirlo y al pasar por Excel.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import {
  fijarElInicio,
  RUTA_DE_SALDOS_DE_CLIENTES as RUTA,
  solicitudDeFavor,
} from './soporte/escenario-de-saldos-de-clientes.js';
import { importarSaldos, plantillaDeSaldosLlena } from './soporte/excel-de-saldos-de-clientes.js';

const VENCIDOS = `${RUTA_DE_CARTERA}/reportes/anticipos-de-servicio-vencidos`;
const RECIBO = {
  autorizacionDelAnticipo: '0f8fad5b-d9cb-469f-a165-70867728950e',
  serieDelAnticipo: 'RA',
  numeroDelAnticipo: '15',
};
const SERVICIO = { anticipoDe: 'servicio', fechaPactadaDePrestacion: '2025-12-20' };
const AVISO_DE_ANTES =
  'Este dinero se recibió en 11/2025, antes de la fecha de inicio: si debió facturarse entonces, consulte a su contador.';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcanticipoinicial');
  await fijarElInicio(e.escenario.cuenta);
});

const cargar = (cambios: Record<string, unknown>) =>
  e.propietario.post(RUTA, solicitudDeFavor(e.clienteId, { saldoPendiente: '1500.00', ...cambios }));
const totalVencido = async () => (await e.propietario.get(VENCIDOS)).cuerpo.total as string;

describe('el saldo a favor inicial dice si es un anticipo', () => {
  it('lo exige el formulario, y el de servicio exige la fecha pactada', async () => {
    const sinDecir = await cargar({ anticipoDe: undefined });
    expect(sinDecir.cuerpo.error.detalles).toEqual([{ campo: 'anticipoDe', mensaje: 'Diga si es un anticipo.' }]);
    const sinFecha = await cargar({ anticipoDe: 'servicio' });
    expect(sinFecha.cuerpo.error.detalles, JSON.stringify(sinFecha.cuerpo)).toMatchObject({
      campo: 'fechaPactadaDePrestacion',
    });
  });

  it.each([
    { caso: 'un recibo de anticipo incompleto', cambios: { ...SERVICIO, serieDelAnticipo: 'A' } },
    { caso: 'un bien con recibo de anticipo', cambios: { anticipoDe: 'bien', ...RECIBO } },
    { caso: 'fecha pactada sin anticipo', cambios: { fechaPactadaDePrestacion: '2025-12-20' } },
    { caso: 'un recibo de anticipo en recibo de pago', cambios: { ...SERVICIO, ...RECIBO, clase: true } },
  ])('rechaza $caso', async ({ cambios }) => {
    const { clase, ...resto } = cambios as Record<string, unknown>;
    const respuesta = await cargar({ ...resto, ...(clase ? { claseDelSaldoAFavor: 'pago_de_control' } : {}) });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
  });

  it('entra al reporte de vencidos, avisa y conserva todo al corregirlo', async () => {
    const creado = await cargar({ ...SERVICIO, ...RECIBO, saldoPendiente: '1500.00' });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ ...SERVICIO, ...RECIBO, avisos: [] });
    expect(await totalVencido()).toBe('1500.00');
    const repetido = await cargar({ ...SERVICIO, ...RECIBO });
    expect(repetido.cuerpo.error.codigo).toBe('dte_de_anticipo_repetido');

    const corregido = await e.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      solicitudDeFavor(e.clienteId, { saldoPendiente: '1400.00', ...SERVICIO, ...RECIBO }),
    );
    expect(corregido.cuerpo, JSON.stringify(corregido.cuerpo)).toMatchObject({ ...SERVICIO, ...RECIBO });
    expect(await totalVencido()).toBe('1400.00');
  });

  it('sin recibo de anticipo, a una inscrita le recuerda que quizá debió facturarlo', async () => {
    const creado = await cargar(SERVICIO);
    expect(creado.cuerpo.avisos, JSON.stringify(creado.cuerpo)).toContain(AVISO_DE_ANTES);
    const deUnBien = await cargar({ anticipoDe: 'bien' });
    expect(deUnBien.cuerpo.avisos).not.toContain(AVISO_DE_ANTES);
    expect(deUnBien.cuerpo.avisos).toHaveLength(1);
  });

  it('el Excel acepta la columna vacía con aviso en la fila, pide la fecha y lo exporta', async () => {
    const fila = {
      Cliente: 'Distribuidora Quiroa',
      Tipo: 'Saldo a favor (anticipo o pago de más)',
      'Fecha de emisión': '15/11/2025',
      'Saldo pendiente': '80.00',
      'Documento que entregará por la venta': 'Factura (recibo de cobro)',
    };
    const subir = async (cambios: Record<string, string>) =>
      importarSaldos(e.propietario, await plantillaDeSaldosLlena(e.propietario, [{ ...fila, ...cambios }]), true);

    const sinDecir = await subir({});
    expect(JSON.stringify(sinDecir.cuerpo)).toContain('entra como pago de más');
    const sinFecha = await subir({ 'Anticipo de': 'Un servicio' });
    expect(JSON.stringify(sinFecha.cuerpo)).toContain('lleva la fecha en que se pactó prestarlo');
    const completo = await subir({ 'Anticipo de': 'Un servicio', 'Fecha pactada': '20/12/2025' });
    expect(JSON.stringify(completo.cuerpo)).toContain('antes de la fecha de inicio');

    const libro = new ExcelJS.Workbook();
    const archivo = (await e.propietario.get(`${RUTA}/exportar`)).cuerpo as Buffer;
    await libro.xlsx.load(archivo as unknown as ExcelJS.Buffer);
    const contenido = JSON.stringify(libro.worksheets[0]!.getSheetValues());
    expect(contenido).toContain('Un servicio');
    expect(contenido).toContain(RECIBO.autorizacionDelAnticipo);
  });
});
