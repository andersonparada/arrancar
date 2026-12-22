/**
 * Inventarios llega a Contabilidad (CT-INV-a) con la base real: la compra marcada va al puente, la recepción la pasa al
 * inventario, las salidas y faltantes lo bajan, anular deshace, la marca reclasifica, el tipo del artículo queda fijo y
 * la cuadratura del mes coincide con el kardex.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  hallazgosDeLaCuenta,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { HOY, configurarEmpresa, instalarDestinoFalso, prepararEscenario } from './soporte/escenario-de-documentos.js';
import { crearArticulo, crearBodega, entrada, salida } from './soporte/escenario-de-kardex.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_POR_RECIBIR,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { datosDeArticulo, crearReferencias } from './inventarios.soporte.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let propietario: ClienteApi;
let aprobador: ClienteApi;
type Cuenta = 'inventario' | 'puente' | 'iva' | 'proveedores' | 'gasto' | 'costo' | 'faltantes' | 'noDeducible';
const cuentas = {} as Record<Cuenta, string>;

const enlazar = (rol: string, cuentaId: string, llave: string | null = null) =>
  propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });

const exito = async (rol: string, cuentaId: string) => {
  const respuesta = await enlazar(rol, cuentaId);
  expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
};

async function cuentaDeInventarios(codigo: string, nombre: string, rubro: string): Promise<string> {
  const resultados = rubro === 'costo_de_ventas';
  const respuesta = await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre, rubro, esDeDetalle: true, naturaleza: 'deudora', claseDeFlujo: 'operacion' },
    tipo: resultados ? 'resultados' : 'balance',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function prepararCuentas(): Promise<void> {
  const raiz = { esDeDetalle: false, naturaleza: 'deudora' };
  await propietario.post('/api/contabilidad/cuentas', { codigo: '1', nombre: 'Activo', ...raiz, tipo: 'balance' });
  await propietario.post('/api/contabilidad/cuentas', { codigo: '6', nombre: 'Gastos', ...raiz, tipo: 'resultados' });
  const detalle = (codigo: string, nombre: string, resultados = false) =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, resultados });
  cuentas.inventario = await cuentaDeInventarios('1.1', 'Inventario de mercadería', 'inventarios');
  cuentas.puente = await cuentaDeInventarios('1.2', 'Compras de inventario', 'inventarios');
  cuentas.iva = await detalle('1.3', 'IVA crédito');
  cuentas.proveedores = await detalle('1.4', 'Proveedores');
  cuentas.gasto = await detalle('6.1', 'Gastos varios', true);
  cuentas.costo = await cuentaDeInventarios('6.2', 'Costo de ventas', 'costo_de_ventas');
  cuentas.faltantes = await detalle('6.3', 'Faltantes', true);
  cuentas.noDeducible = await detalle('6.4', 'Pérdidas no deducibles', true);
}

async function prepararEnlaces(): Promise<void> {
  await exito('inventario', cuentas.inventario);
  await exito('puente_compras_de_inventario', cuentas.puente);
  await exito('iva_credito_fiscal', cuentas.iva);
  await exito('proveedores', cuentas.proveedores);
  await exito('gasto_por_concepto', cuentas.gasto);
  await exito('faltantes_de_inventario', cuentas.faltantes);
  await exito('perdidas_no_deducibles', cuentas.noDeducible);
}

async function prepararInventario(): Promise<void> {
  const concepto = await propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Mercadería', tipoPorOmision: 'bien', esProductoAgropecuario: false, esActivoFijo: false },
    ...{ esInventario: true, activo: true },
  });
  const referencias = await crearReferencias(propietario);
  e.referencias = referencias;
  e.conceptoDeInventarioId = concepto.cuerpo.id;
  e.bodegaId = await crearBodega(propietario);
  e.articuloId = await crearArticulo(propietario, referencias);
}

const MODULOS = ['terceros', 'libro-de-compras', 'inventarios', 'contabilidad'];

beforeAll(async () => {
  instalarDestinoFalso();
  const base = await prepararEscenario(entorno, 'hechosinventarios', MODULOS);
  e = base as EscenarioDeRecepciones;
  propietario = e.cuenta.propietario;
  await configurarEmpresa(e.cuenta, {
    regimenIva: 'general',
    regimenIsr: 'utilidades',
    agenteDeRetencionIva: 'ninguno',
  });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await prepararCuentas();
  await prepararEnlaces();
  await prepararInventario();
  aprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Aprueba ajustes',
    apellidos: 'Contables',
    permisos: [
      'inventarios.ajustes.ver',
      'inventarios.ajustes.aprobar',
      'inventarios.bodegas.ver-todas',
      'inventarios.costos.ver',
    ],
  });
});

const saldos = async () => ({
  inventario: await saldoDeLaCuenta(cuentas.inventario),
  puente: await saldoDeLaCuenta(cuentas.puente),
  gasto: await saldoDeLaCuenta(cuentas.gasto),
});

const hechosConError = () =>
  comoPropietario<{ nombre: string; error_codigo: string }>(
    `select nombre, error_codigo from contabilidad.hechos where empresa_id = $1 and estado = 'con_error'`,
    [e.cuenta.empresaId],
  );

const comprar = () => registrarDocumento(e, { lineas: [lineaDeInventario(e)] });

describe('de la compra a la salida', () => {
  let salidaId = '';

  it('la compra marcada va al puente y no al gasto, y recibirla la pasa al inventario', async () => {
    const { lineaIds } = await comprar();
    expect(await saldos()).toEqual({ inventario: 0, puente: 100_000, gasto: 0 });

    const recibida = await recibir(e, [renglonDeRecepcion(e, lineaIds[0]!, { cantidad: '100', monto: '1000.00' })]);

    expect(recibida.estado, JSON.stringify(recibida.cuerpo)).toBe(201);
    expect(await saldos()).toEqual({ inventario: 100_000, puente: 0, gasto: 0 });
    expect(await hechosConError()).toEqual([]);
  });

  it('la salida a gasto baja el inventario y anularla lo devuelve', async () => {
    const renglones = [{ articuloId: e.articuloId, cantidad: '40' }];
    const salio = await salida(propietario, e, { bodegaId: e.bodegaId, fecha: HOY, renglones });
    expect(salio.estado, JSON.stringify(salio.cuerpo)).toBe(201);
    salidaId = salio.cuerpo.id;
    expect(await saldos()).toEqual({ inventario: 60_000, puente: 0, gasto: 40_000 });

    const anulada = await propietario.post(`/api/inventarios/salidas/${salidaId}/anular`, { motivo: 'Error' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    expect(await saldos()).toEqual({ inventario: 100_000, puente: 0, gasto: 0 });
  });

  it('el faltante sin soporte va a no deducible aunque los faltantes tengan cuenta general', async () => {
    const registrado = await registrarAjuste(propietario, {
      ...{ bodegaId: e.bodegaId, fecha: HOY, lineas: [{ articuloId: e.articuloId, cantidad: '-10' }] },
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);

    const aprobado = await aprobarAjuste(aprobador, registrado.cuerpo.id);

    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBeLessThan(300);
    expect(await saldoDeLaCuenta(cuentas.noDeducible)).toBe(10_000);
    expect(await saldoDeLaCuenta(cuentas.faltantes)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.inventario)).toBe(90_000);
  });

  it('la cuadratura del mes coincide con el kardex', async () => {
    expect(await hallazgosDeLaCuenta(propietario, '1.1 Inventario')).toEqual([]);
    expect(await hallazgosDeLaCuenta(propietario, '1.2 Compras')).toEqual([]);
  });
});

describe('reglas de control', () => {
  it('con existencias no se cambia el tipo de inventario del artículo', async () => {
    const datos = datosDeArticulo(e.referencias, { tipoDeInventario: 'suministros' });

    const respuesta = await propietario.put(`/api/inventarios/articulos/${e.articuloId}`, datos);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(409);
    expect(respuesta.cuerpo.error.codigo).toBe('tipo_de_inventario_fijo');
  });

  it('quitar la marca reclasifica al gasto una vez y devolverla vuelve al puente', async () => {
    const { lineaIds } = await comprar();

    await propietario.post(`${RUTA_POR_RECIBIR}/${lineaIds[0]}/descartar`, { motivo: 'Era gasto' });
    expect(await saldos()).toMatchObject({ puente: 0, gasto: 100_000 });
    await propietario.post(`${RUTA_POR_RECIBIR}/${lineaIds[0]}/devolver`, {});

    expect(await saldos()).toMatchObject({ puente: 100_000, gasto: 0 });
    expect(await hechosConError()).toEqual([]);
  });

  it('sin su enlace, la producción propia queda con error visible y no toca el inventario', async () => {
    const antes = await saldoDeLaCuenta(cuentas.inventario);
    const renglones = [{ articuloId: e.articuloId, cantidad: '5', costoTotal: '50.00' }];

    const respuesta = await entrada(propietario, { bodegaId: e.bodegaId, fecha: HOY, renglones });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await hechosConError()).toEqual([
      { nombre: 'inventarios.entrada_registrada', error_codigo: 'falta_enlace' },
    ]);
    expect(await saldoDeLaCuenta(cuentas.inventario)).toBe(antes);
  });

  it('las cuentas de otro rubro y las causas sin llave se rechazan', async () => {
    expect((await enlazar('inventario', cuentas.gasto)).estado).toBe(400);
    expect((await enlazar('costo_de_ventas', cuentas.inventario)).estado).toBe(400);
    expect((await enlazar('entradas_sin_compra', cuentas.costo)).estado).toBe(400);
    expect((await enlazar('costo_de_ventas', cuentas.costo)).estado).toBe(200);
  });
});
