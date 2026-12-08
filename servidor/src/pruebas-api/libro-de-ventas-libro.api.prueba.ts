/**
 * El libro de ventas del período (LV-5) por la API: columnas del régimen general, notas con signo, el anexo de notas de
 * abono, la factura especial fuera del débito, los anulados por el emisor en cero, el Excel, los permisos, el
 * aislamiento y las cifras que Libro de compras guarda en la foto de la declaración.
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const LIBRO = '/api/libro-de-ventas/libro';
const PERIODO = HOY.slice(0, 7);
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

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventaslibro');
  ajeno = await prepararEscenarioDeVentas(entorno, 'ventaslibroajeno');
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
  const anulada = await registrar({ serie: 'A', numero: '3' });
  await propietario().post(`${RUTA}/${anulada.id}/anular`, {
    causa: 'fel_anulada_en_la_sat',
    motivo: 'Anulada en la SAT',
    fechaDeAnulacion: HOY,
  });
  const porError = await registrar({ serie: 'A', numero: '4' });
  await propietario().post(`${RUTA}/${porError.id}/anular`, { causa: 'error_de_captura', motivo: 'Error' });
  await registrar({ serie: 'M', numero: '1', fechaEmision: primerDiaDelMes(-1) });
  await registrar({ serie: 'J', numero: '1' }, ajeno);
  const crear = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, escenario.cuenta, { nombres, apellidos: 'Libro', permisos });
  soloVer = await crear('Solo ver', ['libro-de-ventas.libro.ver']);
  exportador = await crear('Exportador', ['libro-de-ventas.libro.exportar']);
});

afterAll(() => vi.restoreAllMocks());

describe('libro del período', () => {
  it('reparte las columnas, resta la nota de crédito y deja los abonos y la factura especial fuera del débito', async () => {
    const respuesta = await propietario().get(`${LIBRO}/${PERIODO}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const libro = respuesta.cuerpo;
    expect(libro).toMatchObject({
      periodo: PERIODO,
      regimenIva: 'general',
      tipoDeLibro: 'general',
      titulo: 'Libro de ventas y servicios prestados',
    });
    expect(libro.resumen.totales).toMatchObject({
      bienes: '900.00',
      servicios: '2000.00',
      ivaDebito: '348.00',
      total: '3248.00',
      facturaEspecial: '1000.00',
      notasDeAbono: '500.00',
    });
    expect(libro.resumen).toMatchObject({ debitoFiscalDelPeriodo: '348.00', cantidadDeOperaciones: 3, anulados: 1 });
  });

  it('el anexo de notas de abono va al final y el anulado por el emisor queda en cero con su texto', async () => {
    const { filas } = (await propietario().get(`${LIBRO}/${PERIODO}`)).cuerpo;

    expect(filas.at(-1)).toMatchObject({ esAnexo: true, notasDeAbono: '500.00', total: '0.00' });
    expect(filas.filter((f: { esAnexo: boolean }) => !f.esAnexo)).toHaveLength(5);
    const anulada = filas.find((f: { anulado: boolean }) => f.anulado);
    expect(anulada).toMatchObject({
      numero: '3',
      nombre: 'Anulado por el emisor (SAT o talonario)',
      total: '0.00',
      ivaDebito: '0.00',
    });
    expect(filas.map((f: { numero: string }) => f.numero)).not.toContain('4');
  });

  it('cada mes trae solo sus documentos y un mes vacío da un libro en cero', async () => {
    const anterior = await propietario().get(`${LIBRO}/${primerDiaDelMes(-1).slice(0, 7)}`);
    const vacio = await propietario().get(`${LIBRO}/${primerDiaDelMes(-6).slice(0, 7)}`);

    expect(anterior.cuerpo.filas).toHaveLength(1);
    expect(vacio.cuerpo.filas).toEqual([]);
    expect(vacio.cuerpo.resumen).toMatchObject({ debitoFiscalDelPeriodo: '0.00', cantidadDeOperaciones: 0 });
  });

  it('no mezcla cuentas ni acepta un período mal escrito', async () => {
    const delAjeno = await ajeno.cuenta.propietario.get(`${LIBRO}/${PERIODO}`);
    const mal = await propietario().get(`${LIBRO}/2026-13`);

    expect(delAjeno.cuerpo.filas).toHaveLength(1);
    expect(mal.estado).toBe(400);
  });
});

describe('permisos', () => {
  it('ver el libro exige libro.ver y el Excel, libro.exportar', async () => {
    expect((await exportador.get(`${LIBRO}/${PERIODO}`)).estado).toBe(403);
    expect((await soloVer.get(`${LIBRO}/${PERIODO}`)).estado).toBe(200);
    expect((await soloVer.get(`${LIBRO}/${PERIODO}/exportar`)).estado).toBe(403);
  });
});

describe('Excel del libro', () => {
  it('trae tres hojas: Libro, Anexo de notas de abono y Resumen', async () => {
    const respuesta = await exportador.get(`${LIBRO}/${PERIODO}/exportar`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cabeceras['content-type']).toContain('spreadsheetml');
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(respuesta.cuerpo as ArrayBuffer);
    expect(libro.worksheets.map((hoja) => hoja.name)).toEqual(['Libro', 'Anexo de notas de abono', 'Resumen']);
    expect(libro.getWorksheet('Libro')!.rowCount).toBe(1 + 5);
    expect(libro.getWorksheet('Anexo de notas de abono')!.rowCount).toBe(1 + 1);
  });
});

describe('cifras en la foto de la declaración de Libro de compras', () => {
  const datos = async (periodo: string) =>
    (await propietario().get(`/api/libro-de-compras/libro/sat-2237?periodo=${periodo}`)).cuerpo;
  const cifras = (cuerpo: { ventas: Array<{ cifras: Array<{ clave: string; valor: string }> }> }) =>
    Object.fromEntries(cuerpo.ventas[0]!.cifras.map((c) => [c.clave, c.valor]));

  it('Libro de compras recibe el débito y las operaciones del mes, sin abonos ni facturas especiales', async () => {
    const cuerpo = await datos(PERIODO);

    expect(cuerpo.ventas[0]).toMatchObject({ modulo: 'libro-de-ventas', clave: 'ventas' });
    expect(cifras(cuerpo)).toMatchObject({
      debito: '348.00',
      ingresos: '2900.00',
      cantidad_de_operaciones: '3',
      monto_de_operaciones: '3248.00',
      retenciones_de_iva: '0.00',
    });
  });

  it('un mes sin ventas con el módulo en uso responde 0.00, nunca vacío', async () => {
    const cuerpo = await datos(primerDiaDelMes(-6).slice(0, 7));

    expect(cifras(cuerpo)).toMatchObject({ debito: '0.00', retenciones_de_iva: '0.00', ingresos: '0.00' });
  });
});
