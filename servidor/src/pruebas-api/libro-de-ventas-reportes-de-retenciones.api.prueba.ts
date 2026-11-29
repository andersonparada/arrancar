/**
 * Reportes de retenciones recibidas (LV-6) por la API: las del período con su constancia o sin ella, y las descontadas
 * sin constancia por cliente y antigüedad (el reporte diario del dictamen §4.3).
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias, HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  hacerAgenteElCliente,
  RUTA_CONSTANCIAS as CONSTANCIAS,
  RUTA_RETENCIONES as RETENCIONES,
} from './soporte/escenario-de-retenciones-de-venta.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const REPORTES = '/api/libro-de-ventas/reportes';
const RANGO = `desde=${primerDiaDelMes(-1).slice(0, 7)}&hasta=${HOY.slice(0, 7)}`;
let escenario: EscenarioDeVentas;
let ajeno: EscenarioDeVentas;
let operador: Operador;

const propietario = () => escenario.cuenta.propietario;

/** Una factura de Q11,200.00 al cliente agente; devuelve su documento y su única retención esperada (Q180.00). */
async function facturaConRetencion(numero: string) {
  const lineas = [{ conceptoDeIngresoId: escenario.conceptoId, total: '11200.00' }];
  const respuesta = await propietario().post(
    RUTA,
    documentoDeVentaDePrueba(escenario, { lineas, serie: 'RET', numero }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento.retenciones[0] as { id: string };
}

const descontar = (retencionId: string, fecha: string) =>
  mediador.enviar(operador, 'libro-de-ventas.marcar_retencion_descontada', {
    retencionId,
    cobroId: crypto.randomUUID(),
    fecha,
  });

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasrepret');
  ajeno = await prepararEscenarioDeVentas(entorno, 'ventasrepretajeno');
  await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'otro' });
  await hacerAgenteElCliente(ajeno, { agenteDeRetencionIva: 'otro' });
  const [usuario] = await consultar<{ id: string }>('select id from core.usuarios where usuario = $1', [
    escenario.cuenta.usuario,
  ]);
  const { cuentaId, empresaId } = escenario.cuenta;
  operador = { usuarioId: usuario!.id, cuentaId, empresaId, esSuperacceso: false };
  await facturaConRetencion('1');
  const conConstancia = await facturaConRetencion('2');
  await propietario().post(CONSTANCIAS, {
    clienteId: escenario.clienteId,
    impuesto: 'iva',
    numero: 'C-9',
    fecha: HOY,
    total: '180.00',
    retencionIds: [conConstancia.id],
  });
  await descontar((await facturaConRetencion('3')).id, haceDias(40));
  await descontar((await facturaConRetencion('4')).id, haceDias(5));
});

afterAll(() => vi.restoreAllMocks());

describe('retenciones recibidas', () => {
  it('lista por cliente y mes cada retención con su estado y su constancia, y separa los totales', async () => {
    const respuesta = await propietario().get(`${REPORTES}/retenciones-recibidas?${RANGO}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const { filas, total } = respuesta.cuerpo;
    expect(filas).toHaveLength(4);
    expect(filas.map((f: { estado: string }) => f.estado).sort()).toEqual([
      'con_constancia',
      'descontada_sin_constancia',
      'descontada_sin_constancia',
      'esperada',
    ]);
    expect(filas.find((f: { estado: string }) => f.estado === 'con_constancia')).toMatchObject({
      constancia: 'C-9',
      documento: 'RET-2',
      monto: '180.00',
      nombreDeLaRegla: 'IVA otro agente',
      cliente: 'Distribuidora Quiroa',
    });
    expect(total.monto).toBe('720.00');
    expect(total.grupos.iva).toEqual({ conConstancia: '180.00', sinConstancia: '540.00', total: '720.00' });
    const vacio = { conConstancia: '0.00', sinConstancia: '0.00', total: '0.00' };
    expect(total.grupos.isr).toEqual(vacio);
    expect(total.grupos.facturaEspecial).toEqual(vacio);
  });

  it('una retención anulada ya no aparece', async () => {
    const anulable = await facturaConRetencion('6');
    await propietario().post(`${RETENCIONES}/${anulable.id}/anular`, { motivo: 'Prueba' });

    const { cuerpo } = await propietario().get(`${REPORTES}/retenciones-recibidas?${RANGO}`);

    expect(cuerpo.filas).toHaveLength(4);
  });
});

describe('retenciones descontadas sin constancia', () => {
  it('agrupa por cliente y reparte por antigüedad desde la fecha en que el cliente las descontó', async () => {
    const respuesta = await propietario().get(`${REPORTES}/retenciones-sin-constancia?corte=${HOY}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.clientes).toEqual([
      expect.objectContaining({
        cliente: 'Distribuidora Quiroa',
        cantidad: 2,
        total: '360.00',
        porTramo: ['180.00', '180.00', '0.00', '0.00'],
        masAntiguaDesde: haceDias(40),
        diasDeLaMasAntigua: 40,
      }),
    ]);
    expect(respuesta.cuerpo).toMatchObject({ corte: HOY, total: '360.00', cantidad: 2 });
  });

  it('con un corte anterior solo cuenta lo descontado hasta ese día y sin corte usa hoy', async () => {
    const antes = await propietario().get(`${REPORTES}/retenciones-sin-constancia?corte=${haceDias(10)}`);
    const hoy = await propietario().get(`${REPORTES}/retenciones-sin-constancia`);
    const mal = await propietario().get(`${REPORTES}/retenciones-sin-constancia?corte=ayer`);

    expect(antes.cuerpo).toMatchObject({ cantidad: 1, total: '180.00' });
    expect(hoy.cuerpo.corte).toBe(HOY);
    expect(mal.estado).toBe(400);
  });

  it('no mezcla cuentas y el Excel trae un renglón por cliente y el total', async () => {
    const exportador = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Exportador',
      apellidos: 'Retenciones',
      permisos: ['libro-de-ventas.reportes.exportar'],
    });

    const delAjeno = await ajeno.cuenta.propietario.get(`${REPORTES}/retenciones-sin-constancia?corte=${HOY}`);
    const excel = await exportador.get(`${REPORTES}/retenciones-sin-constancia/exportar?corte=${HOY}`);

    expect(delAjeno.cuerpo.clientes).toEqual([]);
    expect(excel.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(excel.cuerpo as ArrayBuffer);
    expect(libro.getWorksheet('Descontadas sin constancia')!.rowCount).toBe(1 + 1 + 1);
  });
});
