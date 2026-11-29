/**
 * El cuadre SAT contra libro (LV-5b) por la API: DTE sin registrar, anulados en la SAT y vigentes en el libro (con el
 * «rectifique ese mes» si el mes ya se declaró), montos distintos, documentos con FEL que la SAT no tiene, el archivo
 * subido antes del vencimiento, los permisos y el aislamiento. El mapa de columnas de la SAT es supuesto: revisar con
 * el primer cliente.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  filaDeEmitidos,
  listarEmitidos,
  registrarEmitidos,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';
import { declarar, diaDe } from './soporte/escenario-de-periodos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const CUADRE = '/api/libro-de-ventas/cuadre';
const MES = primerDiaDelMes(-2);
const PERIODO = MES.slice(0, 7);
const ANULADO = 12;
let escenario: EscenarioDeVentas;
let ajeno: EscenarioDeVentas;
let sinPermiso: ClienteApi;
let soloVer: ClienteApi;

const propietario = () => escenario.cuenta.propietario;
const del = (periodo: string, cliente = propietario()) => cliente.get(`${CUADRE}/${periodo}`);
const fecha = (mes: string) => `${diaDe(mes)}T10:15:30.123-06:00`;
let loteInicial = '';
const dteDe = async (autorizacion: string) =>
  (await listarEmitidos(propietario(), `?loteId=${loteInicial}&limite=100`)).find(
    (f) => f.autorizacionFel === autorizacion,
  );

async function registrarDeLaBandeja(fila: string[]): Promise<string> {
  const dte = await dteDe(fila[1]!);
  const respuesta = await registrarEmitidos(propietario(), [dte.id]);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.resultados[0].documentoId;
}

async function registrarAMano(cambios: Record<string, unknown>) {
  const cuerpo = documentoDeVentaDePrueba(escenario, { fechaEmision: diaDe(MES), ...cambios });
  const respuesta = await propietario().post(RUTA_DOCUMENTOS_DE_VENTA, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento.id as string;
}

const filas = {
  igual: filaDeEmitidos({ 'Fecha de emisión': fecha(MES), Serie: 'CUA', 'Número del DTE': '1' }),
  pendiente: filaDeEmitidos({ 'Fecha de emisión': fecha(MES), Serie: 'CUA', 'Número del DTE': '2' }),
  distinto: filaDeEmitidos({ 'Fecha de emisión': fecha(MES), Serie: 'CUA', 'Número del DTE': '3' }),
  anulada: filaDeEmitidos({ 'Fecha de emisión': fecha(MES), Serie: 'CUA', 'Número del DTE': '4' }),
};
const autorizacion = (fila: string[]) => fila[1]!;
let manualSinDte = '';

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventascuadre');
  ajeno = await prepararEscenarioDeVentas(entorno, 'ventascuadreajeno');
  sinPermiso = (await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Sin permiso',
    apellidos: 'Cuadre',
    permisos: ['libro-de-ventas.documentos.ver'],
  })) as ClienteApi;
  soloVer = (await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Solo ver',
    apellidos: 'Cuadre',
    permisos: ['libro-de-ventas.libro.ver'],
  })) as ClienteApi;
});

afterAll(() => vi.restoreAllMocks());

describe('el cuadre del mes', () => {
  it('sin nada importado del mes no compara y pide subir el archivo', async () => {
    const respuesta = await del(primerDiaDelMes(-6).slice(0, 7));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ hayCarga: false, cuadra: false, sinDte: { total: 0, filas: [] } });
    expect(respuesta.cuerpo.avisos[0]).toContain('suba el archivo de la SAT');
  });

  it('reparte las diferencias: sin registrar, montos distintos, anulado en la SAT y documento que la SAT no tiene', async () => {
    const subida = await subirEmitidos(propietario(), xlsDeEmitidos(Object.values(filas)));
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    loteInicial = subida.cuerpo.lote.id;
    await registrarDeLaBandeja(filas.igual);
    const anulada = await registrarDeLaBandeja(filas.anulada);
    await registrarAMano({
      tipoDte: 'FACT',
      serie: 'CUA',
      numero: '3',
      autorizacionFel: autorizacion(filas.distinto),
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '2240.00' }],
    });
    manualSinDte = await registrarAMano({
      tipoDte: 'FACT',
      serie: 'MAN',
      numero: '9',
      autorizacionFel: '99999999-1111-4222-8333-444444444444',
    });
    await subirEmitidos(
      propietario(),
      xlsDeEmitidos([filas.anulada.map((celda, i) => (i === ANULADO ? 'Sí' : celda))]),
    );

    const { estado, cuerpo } = await del(PERIODO);

    expect(estado, JSON.stringify(cuerpo)).toBe(200);
    expect(cuerpo).toMatchObject({ hayCarga: true, declarado: false, cuadra: false });
    expect(cuerpo.sinRegistrar.filas.map((f: any) => f.autorizacionFel)).toEqual([autorizacion(filas.pendiente)]);
    expect(cuerpo.sinRegistrar.filas[0]).toMatchObject({ total: '1120.00', iva: '120.00', estado: 'pendiente' });
    expect(cuerpo.montosDistintos.filas).toEqual([
      expect.objectContaining({ totalDelLibro: '2240.00', total: '1120.00', ivaDelLibro: '240.00', iva: '120.00' }),
    ]);
    expect(cuerpo.anuladosEnLaSat.filas).toEqual([
      expect.objectContaining({ documentoId: anulada, rectificar: false }),
    ]);
    expect(cuerpo.sinDte.filas.map((f: any) => f.id)).toEqual([manualSinDte]);
    expect(cuerpo.avisos).toEqual([]);
  });

  it('un mes declarado lleva «rectifique ese mes» en lo anulado en la SAT', async () => {
    expect((await declarar(propietario(), MES)).estado).toBe(200);

    const { cuerpo } = await del(PERIODO);

    expect(cuerpo.declarado).toBe(true);
    expect(cuerpo.anuladosEnLaSat.filas[0].rectificar).toBe(true);
    expect(cuerpo.avisos).toEqual([expect.stringContaining('rectifique ese mes')]);
  });

  it('el archivo de un mes que aún no vence no es definitivo', async () => {
    const mesActual = HOY.slice(0, 7);
    await subirEmitidos(propietario(), xlsDeEmitidos([filaDeEmitidos({ Serie: 'ACT', 'Número del DTE': '1' })]));

    const { cuerpo } = await del(mesActual);

    expect(cuerpo).toMatchObject({ hayCarga: true, importacionNoDefinitiva: true, ultimaImportacion: HOY });
    expect(cuerpo.avisos[0]).toContain('antes del vencimiento de la declaración');
  });
});

describe('casos que el cuadre no debe dejar pasar', () => {
  const MES_B = primerDiaDelMes(-4);
  const PERIODO_B = MES_B.slice(0, 7);
  const fechaB = `${diaDe(MES_B)}T10:15:30.123-06:00`;

  it('un DTE vigente en la SAT cuyo registro se anuló en el libro sigue sin registrar', async () => {
    const fila = filaDeEmitidos({ 'Fecha de emisión': fechaB, Serie: 'ANU', 'Número del DTE': '5' });
    const subida = await subirEmitidos(propietario(), xlsDeEmitidos([fila]));
    loteInicial = subida.cuerpo.lote.id;
    const documentoId = await registrarDeLaBandeja(fila);
    const baja = await propietario().post(`${RUTA_DOCUMENTOS_DE_VENTA}/${documentoId}/anular`, {
      causa: 'fel_anulada_en_la_sat',
      motivo: 'Anulado por el emisor (SAT o talonario)',
      fechaDeAnulacion: diaDe(MES_B),
    });
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBe(200);

    const { cuerpo } = await del(PERIODO_B);

    expect(cuerpo.cuadra).toBe(false);
    expect(cuerpo.sinRegistrar.filas.map((f: any) => f.autorizacionFel)).toEqual([autorizacion(fila)]);
    expect(cuerpo.sinRegistrar.filas[0]).toMatchObject({ razon: 'anulado_en_el_libro', documentoId });
  });

  it('un DTE registrado en el libro de otro mes se lista sin registrar con el período del libro', async () => {
    const mes = primerDiaDelMes(-7);
    const fila = filaDeEmitidos({
      'Fecha de emisión': `${diaDe(mes)}T10:15:30.123-06:00`,
      Serie: 'OTR',
      'Número del DTE': '1',
    });
    const subida = await subirEmitidos(propietario(), xlsDeEmitidos([fila]));
    loteInicial = subida.cuerpo.lote.id;
    const id = await registrarAMano({
      fechaEmision: primerDiaDelMes(-6),
      tipoDte: 'FACT',
      serie: 'OTR',
      numero: '1',
      autorizacionFel: autorizacion(fila),
    });

    const { cuerpo } = await del(mes.slice(0, 7));

    expect(cuerpo.cuadra).toBe(false);
    expect(cuerpo.sinRegistrar.filas).toEqual([
      expect.objectContaining({ razon: 'en_otro_periodo', documentoId: id, periodoDelLibro: primerDiaDelMes(-6) }),
    ]);
    expect(cuerpo.montosDistintos.total).toBe(0);
  });

  it('un documento en moneda extranjera no se lista como algo que la SAT no tiene', async () => {
    const mes = primerDiaDelMes(-5);
    await subirEmitidos(
      propietario(),
      xlsDeEmitidos([filaDeEmitidos({ 'Fecha de emisión': `${diaDe(mes)}T10:15:30.123-06:00`, Serie: 'MON' })]),
    );
    const id = await registrarAMano({
      fechaEmision: diaDe(mes),
      tipoDte: 'FACT',
      serie: 'USD',
      numero: '10',
      autorizacionFel: 'aaaaaaaa-1111-4222-8333-444444444444',
    });
    await consultar(
      "update libro_de_ventas.documentos set moneda = 'USD', tipo_de_cambio = 7.8, fecha_del_tipo_de_cambio = fecha_emision, total_en_moneda = round(total / 7.8, 2) where id = $1",
      [id],
    );

    const { cuerpo } = await del(mes.slice(0, 7));

    expect(cuerpo.sinDte.filas.map((f: any) => f.id)).not.toContain(id);
  });
});

describe('permisos y aislamiento', () => {
  it('pide libro.ver; con él se ve el cuadre y sin él da 403', async () => {
    expect((await del(PERIODO, soloVer)).estado).toBe(200);
    expect((await del(PERIODO, sinPermiso)).estado).toBe(403);
  });

  it('otra empresa no ve lo importado ni lo registrado', async () => {
    const { cuerpo } = await del(PERIODO, ajeno.cuenta.propietario);

    expect(cuerpo).toMatchObject({ hayCarga: false, sinRegistrar: { total: 0 }, sinDte: { total: 0 } });
  });

  it('un período mal escrito da 400', async () => {
    expect((await del('2026-13')).estado).toBe(400);
  });
});
