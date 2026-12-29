/**
 * VCJ-15: el interés por mora cuando una factura regulariza comprobantes de control, incluido el comprobante con que
 * se cobró interés, y los reportes a una fecha pasada.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { archivoDeInstalacion } from '../modulos/core/configuracion/infraestructura/archivo-de-instalacion.js';
import { RecibirDocumento } from '../modulos/cuentas-por-cobrar/aplicacion/casos-uso/recibir-documento.js';
import { VERSION_DEL_AVISO } from '../modulos/cuentas-por-cobrar/dominio/intereses/aviso.js';
import { sumarDias } from '../modulos/cuentas-por-cobrar/dominio/intereses/fechas.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarMostrador, sembrarComprobante, type Mostrador } from './soporte/escenario-de-comprobantes.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { P } from './ventas-y-cobros.soporte.js';

const RUTA = `/api/${P}/intereses`;
const REFERENCIA: Record<string, unknown> = {
  'cuentas-por-cobrar.intereses.promedio_de_referencia': 13.05,
  'cuentas-por-cobrar.intereses.fuente_de_referencia': 'Banco de Guatemala',
  'cuentas-por-cobrar.intereses.fecha_de_referencia': '2026-11-30',
};
/** El interés de A (Q1,000 al 18 %) hasta hace 10 días, cobrado con un comprobante. */
const COBRADO = '38.96';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let mostrador: Mostrador;
let factura: string;

const propietario = () => e.cuenta.propietario;
const calculo = async () => (await propietario().get(`${RUTA}/clientes/${e.clienteId}`)).cuerpo;

async function pagar(cargoId: string, monto: string): Promise<string> {
  const pago = await propietario().post(`/api/${P}/pagos`, {
    ...{ turnoId: mostrador.turnoId, clienteId: e.clienteId, medioId: mostrador.efectivo, monto },
    ...{ aplicaciones: [{ cargoId, monto }], claveDeIdempotencia: randomUUID() },
  });
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
  return pago.cuerpo.recibos[0].cobroId;
}

const comprobante = (numero: string, total: string, [emision, vencimiento]: [number, number]) =>
  sembrarComprobante(e, mostrador, {
    ...{ numero, total },
    ...{ emision: sumarDias(HOY, emision), vencimiento: sumarDias(HOY, vencimiento) },
  });

async function pactar(): Promise<void> {
  vi.spyOn(archivoDeInstalacion, 'valor').mockImplementation((clave) => REFERENCIA[clave]);
  await propietario().post(`${RUTA}/encender`, { motivo: 'Lo pide él', versionDelAviso: VERSION_DEL_AVISO });
  const imagen = await crearImagenPng(80, 60);
  const archivo = await propietario().subirImagen('POST', `${RUTA}/pactos/archivos`, imagen);
  const pacto = await propietario().post(`${RUTA}/pactos`, {
    ...{ clienteId: e.clienteId, archivoId: archivo.cuerpo.archivoId, tasaAnual: 18, desde: sumarDias(HOY, -120) },
    ...{ usoDelCliente: 'reventa', justificacionDelUso: 'Revende', entregoCopia: true, motivoDeLaTasa: 'Costo' },
  });
  expect(pacto.estado, JSON.stringify(pacto.cuerpo)).toBe(201);
}

async function regularizar(comprobantes: string[], total: string): Promise<string> {
  const original = RecibirDocumento.prototype.ejecutar;
  vi.spyOn(RecibirDocumento.prototype, 'ejecutar').mockImplementation(function (this: RecibirDocumento, quien, orden) {
    return original.call(this, quien, { ...orden, sustituyeCargos: comprobantes });
  });
  const lineas = [{ conceptoDeIngresoId: e.conceptoId, total }];
  const respuesta = await propietario().post(
    RUTA_LIBRO,
    documentoDeVentaDePrueba(e, { serie: 'R', numero: '1', lineas }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const [fila] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.documentos where documento_id = $1',
    [respuesta.cuerpo.documento.id],
  );
  return fila!.id;
}

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar'];
  e = await prepararEscenarioDeVentas(entorno, 'interesregularizado', modulos);
  await comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set caja = true, cartera = true where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  mostrador = await armarMostrador(e);
  await pactar();
  const a = await comprobante('CV-1', '1000.00', [-100, -89]);
  const b = await comprobante('CV-2', '9000.00', [-60, -30]);
  const interes = await comprobante('CV-3', COBRADO, [-10, -10]);
  await pagar(b, '100.00');
  const documentado = await propietario().post(`${RUTA}/documentar`, {
    ...{ clienteId: e.clienteId, documentoId: interes, lineas: [{ cargoId: a, importe: COBRADO }] },
  });
  expect(documentado.estado, JSON.stringify(documentado.cuerpo)).toBe(204);
  factura = await regularizar([a, b, interes], '10038.96');
});

describe('interés de una factura que regulariza comprobantes', () => {
  it('corre por comprobante, sin interés sobre el interés ni ofrecer la factura para cobrar más', async () => {
    const estado = await calculo();
    // A: 89 días sobre Q1,000 (Q43.89); B: 30 días sobre Q9,000 (Q133.15).
    expect(estado.cargos).toEqual([
      expect.objectContaining({
        ...{ cargoId: factura, capital: '10000.00', capitalPendiente: '9900.00' },
        ...{ interes: '177.04', documentado: COBRADO, pendiente: '138.08' },
      }),
    ]);
    expect(estado.documentosDeInteres).toEqual([factura]);
    expect(estado.documentos).toEqual([]);
  });

  it('a una fecha pasada no resta lo que se documentó después', async () => {
    const reporte = await propietario().get(`${RUTA}/corridos?hasta=${sumarDias(HOY, -20)}`);
    // A: 69 días (Q34.03); B: 10 días (Q44.38).
    expect(reporte.cuerpo.cargos).toEqual([
      expect.objectContaining({ interes: '78.41', documentado: '0.00', pendiente: '78.41' }),
    ]);
    const posterior = await propietario().get(`${RUTA}/corridos?hasta=${sumarDias(HOY, -10)}`);
    expect(posterior.cuerpo.cargos[0]).toMatchObject({ documentado: COBRADO });
  });

  it('el recibo reserva del interés documentado solo lo que falta, no el capital de la factura', async () => {
    const cobroId = await pagar(factura, '10.00');
    const reserva = await propietario().get(`${RUTA}/recibos/${cobroId}`);
    // Q138.08 sin documentar más Q28.96 que faltan del interés ya cobrado con comprobante.
    expect(reserva.cuerpo.monto).toBe('167.04');
    expect((await calculo()).cargos[0]).toMatchObject({ capitalPendiente: '9900.00', interes: '177.04' });
  });
});
