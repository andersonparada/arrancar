/**
 * Reportes de ventas (LV-6) por la API: débito fiscal que cuadra con el libro, ventas por cliente y por concepto con las
 * notas netas, ventas de activos fijos, el año del pequeño contribuyente, el Excel, los permisos y el aislamiento.
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  registrarCliente,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const REPORTES = '/api/libro-de-ventas/reportes';
const PERIODO = HOY.slice(0, 7);
const ANTERIOR = primerDiaDelMes(-1).slice(0, 7);
const RANGO = `desde=${ANTERIOR}&hasta=${PERIODO}`;
let escenario: EscenarioDeVentas;
let ajeno: EscenarioDeVentas;
let soloVer: ClienteApi;
let exportador: ClienteApi;

const propietario = () => escenario.cuenta.propietario;
const registrar = async (cambios: Record<string, unknown> = {}, donde = escenario) => {
  const respuesta = await donde.cuenta.propietario.post(RUTA, documentoDeVentaDePrueba(donde, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento as { id: string };
};
const lineas = (total: string, concepto = escenario.conceptoId) => [{ conceptoDeIngresoId: concepto, total }];

async function conceptoDelActivo(): Promise<string> {
  const lista = (await propietario().get('/api/libro-de-ventas/conceptos-de-ingreso')).cuerpo as Array<{
    id: string;
    claveDeSistema: string | null;
  }>;
  return lista.find((concepto) => concepto.claveDeSistema === 'venta_de_activo_fijo')!.id;
}

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasreportes');
  ajeno = await prepararEscenarioDeVentas(entorno, 'ventasreportesajeno');
  const factura = await registrar({ serie: 'A', numero: '1', lineas: lineas('1120.00') });
  await registrar({ serie: 'A', numero: '2', lineas: lineas('2240.00', escenario.servicioId) });
  await registrar({
    tipo: 'nota_de_credito',
    documentoAfectadoId: factura.id,
    serie: 'N',
    numero: '1',
    lineas: lineas('112.00'),
  });
  await registrar({
    tipo: 'nota_de_abono',
    documentoAfectadoId: factura.id,
    serie: 'B',
    numero: '1',
    lineas: lineas('500.00'),
  });
  await registrar({
    tipo: 'factura_especial_recibida',
    serie: 'E',
    numero: '1',
    confirmar: { motivo: 'Prueba de la factura especial' },
    lineas: lineas('1120.00'),
  });
  await registrar({ serie: 'AF', numero: '1', lineas: lineas('560.00', await conceptoDelActivo()) });
  const anulada = await registrar({ serie: 'A', numero: '3' });
  await propietario().post(`${RUTA}/${anulada.id}/anular`, { causa: 'error_de_captura', motivo: 'Error' });
  await registrar({ serie: 'M', numero: '1', fechaEmision: primerDiaDelMes(-1), lineas: lineas('1120.00') });
  const otro = await registrarCliente(escenario.cuenta, 'Otro cliente');
  await registrar({ serie: 'O', numero: '1', clienteId: otro.clienteId, lineas: lineas('112.00') });
  await registrar({ serie: 'J', numero: '1' }, ajeno);
  const crear = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, escenario.cuenta, { nombres, apellidos: 'Reportes', permisos });
  soloVer = await crear('Solo ver', ['libro-de-ventas.reportes.ver']);
  exportador = await crear('Exportador', ['libro-de-ventas.reportes.exportar']);
});

afterAll(() => vi.restoreAllMocks());

describe('débito fiscal', () => {
  it('reparte por rubro, resta la nota de crédito y cuadra con el resumen del libro de cada mes', async () => {
    const respuesta = await propietario().get(`${REPORTES}/debito-fiscal?${RANGO}`);
    const libro = await propietario().get(`/api/libro-de-ventas/libro/${PERIODO}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [anterior, actual] = respuesta.cuerpo.meses;
    expect(anterior).toMatchObject({ bienes: '1000.00', debitoFiscal: '120.00' });
    expect(actual).toMatchObject({
      bienes: '1500.00',
      servicios: '2000.00',
      debitoDeFacturas: '432.00',
      debitoDeNotasDeCredito: '-12.00',
      debitoFiscal: '420.00',
    });
    expect(actual.debitoFiscal).toBe(libro.cuerpo.resumen.debitoFiscalDelPeriodo);
    expect(respuesta.cuerpo.total.debitoFiscal).toBe('540.00');
  });

  it('un mes sin ventas sale en cero y un rango mal pedido se rechaza', async () => {
    const vacio = primerDiaDelMes(-6).slice(0, 7);

    const respuesta = await propietario().get(`${REPORTES}/debito-fiscal?desde=${vacio}&hasta=${vacio}`);
    const sinRango = await propietario().get(`${REPORTES}/debito-fiscal`);
    const alReves = await propietario().get(`${REPORTES}/debito-fiscal?desde=${PERIODO}&hasta=${ANTERIOR}`);

    expect(respuesta.cuerpo.meses).toEqual([expect.objectContaining({ debitoFiscal: '0.00', bienes: '0.00' })]);
    expect(sinRango.estado).toBe(400);
    expect(alReves.estado).toBe(400);
    expect(alReves.cuerpo.error.codigo).toBe('parametro_de_reporte_invalido');
  });
});

describe('ventas por cliente y por concepto', () => {
  it('por cliente trae las ventas, las notas y las ventas netas, sin abonos, facturas especiales ni anulados', async () => {
    const { cuerpo } = await propietario().get(`${REPORTES}/ventas-por-cliente?${RANGO}`);

    expect(cuerpo.filas.map((f: { cliente: string }) => f.cliente)).toEqual(['Distribuidora Quiroa', 'Otro cliente']);
    expect(cuerpo.filas[0]).toMatchObject({
      documentos: 5,
      ventas: '4500.00',
      notasDeCredito: '-100.00',
      ventasNetas: '4400.00',
      ivaNeto: '528.00',
      totalNeto: '4928.00',
    });
    expect(cuerpo.total).toMatchObject({ documentos: 6, ventasNetas: '4500.00', totalNeto: '5040.00' });
  });

  it('por concepto suma las líneas con la nota restando', async () => {
    const { cuerpo } = await propietario().get(`${REPORTES}/ventas-por-concepto?${RANGO}`);

    const por = Object.fromEntries(cuerpo.filas.map((f: { concepto: string }) => [f.concepto, f]));
    expect(por['Venta de bienes de prueba']).toMatchObject({ tipo: 'bien', lineas: 4, base: '2000.00', iva: '240.00' });
    expect(por['Servicios de prueba']).toMatchObject({ tipo: 'servicio', base: '2000.00', total: '2240.00' });
    expect(por['Venta de activo fijo']).toMatchObject({ base: '500.00' });
    expect(cuerpo.total.base).toBe('4500.00');
  });
});

describe('ventas de activos fijos y año del pequeño contribuyente', () => {
  it('lista solo las líneas con el concepto de sistema y dice si llegaron a su destino', async () => {
    const { cuerpo } = await propietario().get(`${REPORTES}/ventas-de-activos-fijos?${RANGO}`);

    expect(cuerpo.filas).toEqual([
      expect.objectContaining({
        numero: '1',
        serie: 'AF',
        base: '500.00',
        iva: '60.00',
        total: '560.00',
        procesadoEnDestino: false,
      }),
    ]);
    expect(cuerpo.total.total).toBe('560.00');
  });

  it('el año trae doce meses contra el límite de la instalación', async () => {
    const { cuerpo } = await propietario().get(
      `${REPORTES}/ventas-del-anio-del-pequeno-contribuyente?anio=${HOY.slice(0, 4)}`,
    );

    expect(cuerpo.meses).toHaveLength(12);
    expect(cuerpo.limite).toBe('500285.00');
    const mes = cuerpo.meses.find((m: { periodo: string }) => m.periodo === `${PERIODO}-01`);
    expect(mes).toMatchObject({ ventas: '3500.00', aviso: null });
  });
});

describe('permisos, Excel y aislamiento', () => {
  it('ver pide reportes.ver y exportar, reportes.exportar', async () => {
    expect((await exportador.get(`${REPORTES}/debito-fiscal?${RANGO}`)).estado).toBe(403);
    expect((await soloVer.get(`${REPORTES}/debito-fiscal?${RANGO}`)).estado).toBe(200);
    expect((await soloVer.get(`${REPORTES}/debito-fiscal/exportar?${RANGO}`)).estado).toBe(403);
  });

  it('el Excel trae una hoja con un renglón por mes y el total', async () => {
    const respuesta = await exportador.get(`${REPORTES}/debito-fiscal/exportar?${RANGO}`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cabeceras['content-disposition']).toContain(`debito-fiscal-${ANTERIOR}-a-${PERIODO}.xlsx`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(respuesta.cuerpo as ArrayBuffer);
    expect(libro.worksheets.map((hoja) => hoja.name)).toEqual(['Débito fiscal']);
    expect(libro.getWorksheet('Débito fiscal')!.rowCount).toBe(1 + 2 + 1);
  });

  it('no mezcla cuentas', async () => {
    const delAjeno = await ajeno.cuenta.propietario.get(`${REPORTES}/ventas-por-cliente?${RANGO}`);

    expect(delAjeno.cuerpo.filas).toHaveLength(1);
    expect(delAjeno.cuerpo.filas[0]).toMatchObject({ documentos: 1, ventas: '1000.00' });
  });
});
