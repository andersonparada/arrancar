/**
 * CXC-3b de punta a punta: una factura de Libro de ventas regulariza dos comprobantes de control ya abonados. Libro de
 * ventas todavía no envía `sustituyeCargos` (llega con VCJ-9), así que la prueba lo agrega a la orden que recibe la
 * cartera; todo lo demás es el camino real.
 */
import { randomUUID } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { RecibirDocumento } from '../modulos/cuentas-por-cobrar/aplicacion/casos-uso/recibir-documento.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { CAJAS, P, TURNOS, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const PAGOS = `/api/${P}/pagos`;

let e: EscenarioDeVentas;
let comprobantes: string[];
let recibos: unknown;
let cobroId: string;

const propietario = () => e.cuenta.propietario;

interface Mostrador {
  cajaId: string;
  turnoId: string;
  efectivo: string;
  formaId: string;
  productoId: string;
}

async function armarMostrador(): Promise<Mostrador> {
  const caja = await propietario().post(CAJAS, { nombre: 'Caja', localidadId: null, bodegaId: null, activa: true });
  const cajaId = caja.cuerpo.id as string;
  const turno = await propietario().post(TURNOS, { cajaId, fondoInicial: '0.00' });
  const medios = (await propietario().get(`/api/${P}/medios-de-pago`)).cuerpo as {
    id: string;
    claveDeSistema: string | null;
  }[];
  const forma = await propietario().post(`/api/${P}/formas`, {
    nombre: 'Mostrador',
    activa: true,
    tituloDelComprobante: 'Comprobante de venta',
    plantilla: 'ticket_80',
    admiteCredito: false,
    aplicaATodasLasCajas: true,
    aplicaATodosLosUsuarios: true,
    cajas: [],
    usuarios: [],
    prefijo: 'CV',
  });
  const producto = await propietario().post(`/api/${P}/productos`, {
    nombre: 'Flete',
    codigo: null,
    tipo: 'servicio',
    articuloId: null,
    descarga: null,
    precio: '50.00',
    categoriaDeVenta: null,
    conceptoDeIngresoId: null,
    claseFiscal: 'gravada',
    activo: true,
    componentes: [],
  });
  return {
    cajaId,
    turnoId: turno.cuerpo.id,
    efectivo: medios.find(({ claveDeSistema }) => claveDeSistema === 'efectivo')!.id,
    formaId: forma.cuerpo.id,
    productoId: producto.cuerpo.id,
  };
}

/** La venta de control al crédito llega con VCJ-8: el cargo se siembra sobre una venta de contado. */
async function sembrarComprobante(mostrador: Mostrador, total: string, numero: string): Promise<string> {
  const venta = await propietario().post(VENTAS, {
    cajaId: mostrador.cajaId,
    formaId: mostrador.formaId,
    clienteId: e.clienteId,
    claveDeIdempotencia: randomUUID(),
    motivoDeControl: 'contingencia',
    lineas: [{ productoId: mostrador.productoId, cantidad: '1' }],
    pagos: [{ medioId: mostrador.efectivo, monto: '50.00' }],
  });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.documentos
       (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, venta_id, numero, fecha_emision, vencimiento, total)
     values ($1, $2, 'venta_de_control', 'cargo', 'comprobante_interno', $3, $4, $5, current_date - 10,
       current_date - 5, $6) returning id`,
    [e.cuenta.empresaId, e.cuenta.cuentaId, e.clienteId, venta.cuerpo.id, numero, total],
  );
  return fila!.id;
}

beforeAll(async () => {
  e = await prepararEscenarioDeVentas(entorno, 'trasladodedeuda', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
  await comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set caja = true, cartera = true where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  const mostrador = await armarMostrador();
  comprobantes = [
    await sembrarComprobante(mostrador, '100.00', 'CV-901'),
    await sembrarComprobante(mostrador, '50.00', 'CV-902'),
  ];
  const pago = await propietario().post(PAGOS, {
    turnoId: mostrador.turnoId,
    clienteId: e.clienteId,
    medioId: mostrador.efectivo,
    monto: '30.00',
    aplicaciones: comprobantes.map((cargoId) => ({ cargoId, monto: '15.00' })),
    claveDeIdempotencia: randomUUID(),
  });
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
  cobroId = pago.cuerpo.recibos[0].cobroId;
  recibos = (await propietario().get(`${PAGOS}/${cobroId}/recibos`)).cuerpo;
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Registra en el Libro una factura de Q150.00 que regulariza los dos comprobantes. */
function facturarRegularizando() {
  const original = RecibirDocumento.prototype.ejecutar;
  vi.spyOn(RecibirDocumento.prototype, 'ejecutar').mockImplementation(function (this: RecibirDocumento, quien, orden) {
    return original.call(this, quien, { ...orden, sustituyeCargos: comprobantes });
  });
  const lineas = [{ conceptoDeIngresoId: e.conceptoId, total: '150.00' }];
  return propietario().post(RUTA_LIBRO, documentoDeVentaDePrueba(e, { serie: 'R', numero: '12', lineas }));
}

const cargos = () =>
  comoPropietario<{ origen: string; estado: string; hereda_vencimiento: boolean; antes: boolean; total: string }>(
    `select origen, estado, hereda_vencimiento, vencimiento < fecha_emision as antes, total::text
     from cuentas_por_cobrar.documentos where empresa_id = $1 order by origen, numero`,
    [e.cuenta.empresaId],
  );

describe('una factura que regulariza comprobantes de control', () => {
  let documentoId: string;

  it('con un castigo vigente se rechaza y nada cambia', async () => {
    const [castigo] = await comoPropietario<{ id: string }>(
      `insert into cuentas_por_cobrar.castigos (empresa_id, numero, anio_de_numero, cliente_id, cargo_id, fecha, monto,
         causa, motivo, respaldo, regimen_isr_de_la_empresa)
       values ($1, 1, 0, $2, $3, current_date, 10, 'otra', 'Prueba', 'Acta', 'sin_dato') returning id`,
      [e.cuenta.empresaId, e.clienteId, comprobantes[0]],
    );
    const antes = await cargos();
    const rechazada = await facturarRegularizando();
    expect(rechazada.cuerpo.error.codigo).toBe('regularizacion_con_castigo');
    expect(await cargos()).toEqual(antes);
    await comoPropietario('delete from cuentas_por_cobrar.castigos where id = $1', [castigo!.id]);
  });

  it('la factura hereda el vencimiento, los comprobantes quedan sustituidos y el recibo no cambia', async () => {
    const factura = await facturarRegularizando();
    expect(factura.estado, JSON.stringify(factura.cuerpo)).toBe(201);
    documentoId = factura.cuerpo.documento.id;
    expect(await cargos()).toEqual([
      expect.objectContaining({ origen: 'libro_de_ventas', hereda_vencimiento: true, antes: true, total: '150.00' }),
      expect.objectContaining({ origen: 'venta_de_control', estado: 'sustituido' }),
      expect.objectContaining({ origen: 'venta_de_control', estado: 'sustituido' }),
    ]);
    expect((await propietario().get(`${PAGOS}/${cobroId}/recibos`)).cuerpo).toEqual(recibos);
    const ficha = await propietario().get(`/api/${P}/cobros/${cobroId}`);
    expect(ficha.cuerpo.aplicaciones.filter(({ vigente }: { vigente: boolean }) => vigente)).toEqual([
      expect.objectContaining({ documento: 'R-12' }),
      expect.objectContaining({ documento: 'R-12' }),
    ]);
  });

  it('esa factura no se anula mientras la regularización siga en pie', async () => {
    const anulada = await propietario().post(`${RUTA_LIBRO}/${documentoId}/anular`, {
      causa: 'fel_anulada_en_la_sat',
      motivo: 'Anulado por el emisor (SAT o talonario)',
      fechaDeAnulacion: HOY,
    });
    expect(anulada.cuerpo.error.codigo).toBe('cargo_regularizado');
  });
});
