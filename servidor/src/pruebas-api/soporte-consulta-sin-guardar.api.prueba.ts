/** SOP-1: las diez rutas marcadas `consulta` responden a soporte y no guardan nada. */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { RUTA_DE_DIAS } from './planilla-dias.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  personaNueva,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararBandejaGeneral, RUTA_DTE, type BandejaGeneral } from './soporte/escenario-de-bandeja.js';
import {
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  RUTA_DE_CICLOS,
} from './soporte/escenario-de-ciclos.js';
import { documentoDePrueba, nitValido, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  articuloConLotes,
  AYER,
  lineaPendiente,
  permitirVencidos,
  ventaDelLote,
  venderDelLote,
} from './soporte/escenario-de-lotes-a-la-venta.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { filasDe, soporteEn } from './soporte/soporte-no-opera.js';
import { prepararDescarga, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();

/** Soporte pide la consulta y las tablas de la empresa quedan con las mismas filas. */
async function consulta(empresaId: string, ruta: string, peticion: { cuerpo: unknown; tablas: string[] }) {
  const antes = await filasDe(empresaId, ...peticion.tablas);
  const soporte = await soporteEn(entorno, empresaId);

  const respuesta = await soporte.post(ruta, peticion.cuerpo);

  expect(respuesta.estado, `${ruta} ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
  expect(await filasDe(empresaId, ...peticion.tablas)).toEqual(antes);
}

it('las sugerencias de concepto de Bancos', async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Sop sugiere',
    usuario: 'propietariosopsugiere',
    modulos: ['bancos'],
  });
  const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, 'Sugerencias', '100.00');
  const tablas = ['bancos.movimientos'];
  const nota = { tipo: 'debito', cuentaBancariaId, fecha: '2026-02-10', monto: '7.80', beneficiario: 'Ferretería' };
  const cheque = { cuentaBancariaId, fecha: '2026-02-10', beneficiario: 'Ferretería' };

  await consulta(cuenta.empresaId, '/api/bancos/notas/sugerir-concepto', { cuerpo: nota, tablas });
  await consulta(cuenta.empresaId, '/api/bancos/cheques/sugerir-concepto', { cuerpo: cheque, tablas });
});

describe('las de Libro de compras', () => {
  let bandeja: BandejaGeneral;

  beforeAll(async () => {
    bandeja = await prepararBandejaGeneral(entorno, { usuario: 'bandejasop', nitDelProveedor: nitValido('4800101') });
  });

  it('calcular un documento y ver la vista previa de la bandeja', async () => {
    const { empresaId } = bandeja.escenario.cuenta;
    const tablas = ['libro_de_compras.documentos', 'libro_de_compras.dte_recibidos'];
    const id = await bandeja.sembrar({ nitEmisor: nitValido('4600001'), nombreEmisor: 'PROVEEDOR NUEVO, S.A.' });
    const terceros = () => comoPropietario('select count(*)::int as n from terceros.terceros', []);
    const antes = await terceros();

    await consulta(empresaId, `${RUTA_DOCUMENTOS}/calcular`, {
      cuerpo: documentoDePrueba(bandeja.escenario),
      tablas,
    });
    await consulta(empresaId, `${RUTA_DTE}/vista-previa`, { cuerpo: { ids: [id] }, tablas });

    expect(await terceros()).toEqual(antes);
  });
});

describe('lo que se autorizaría de un lote vencido', () => {
  let e: EscenarioConDescarga;
  const tablas = ['cuentas_por_cobrar.ventas', 'cuentas_por_cobrar.autorizaciones_de_caja', 'inventarios.movimientos'];
  const ver = (tipo: string, cuerpo: Record<string, unknown>) =>
    consulta(e.cuenta.empresaId, `/api/${P}/lotes-vencidos/${tipo}`, { cuerpo: { tipo, ...cuerpo }, tablas });

  beforeAll(async () => {
    e = await prepararDescarga(entorno, 'VencidosDeSoporte');
    await permitirVencidos(entorno, e.cuenta.empresaId);
    await comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
      [e.cuenta.empresaId],
    );
  });

  it('al vender, al entregar y al descargar', async () => {
    const { clienteId } = await registrarCliente(e.cuenta, 'Pedido de soporte');
    const { productoId, lote } = await articuloConLotes(e);
    const loteId = await lote(AYER, 2);
    const venta = ventaDelLote(e, { productoId, loteId, cantidad: 2 });
    const pedido = await e.vendedor.post(VENTAS, {
      ...venta,
      clienteId,
      entrega: 'pendiente',
      motivoDeControl: 'pedido_sin_entrega',
      anticipo: { naturaleza: 'bien' },
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const pendiente = await venderDelLote(e, { productoId, loteId: await lote(null, 0), cantidad: 2 });
    const { lineaId } = await lineaPendiente(e, pendiente.cuerpo.id);
    const { cajaId, claveDeIdempotencia, lineas } = venta;

    await ver('venta', { cajaId, claveDeIdempotencia, lineas });
    await ver('entrega', { ventaId: pedido.cuerpo.id, lotes: [{ lineaId: pedido.cuerpo.lineas[0].id, loteId }] });
    await ver('descarga', { lineaId, lotes: [{ loteId: await lote(AYER, 2), cantidad: '2' }] });
  });
});

it('la propuesta de cierre de un ciclo', async () => {
  const e = await armarEscenarioDeSiembras(entorno, 'propietariosoppropuesta');
  const { propietario } = e.cuenta;
  const parcelaId = await crearParcelaSembrable(e, { codigo: 'P-CIE', uso: 'cultivo_anual' });
  const ciclo = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId));
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  await propietario.post(`${RUTA_DE_CICLOS}/${ciclo.cuerpo.id}/siembra`, { fecha: '2026-05-02' });
  const referencias = await crearReferencias(propietario);
  const articuloId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId: ciclo.cuerpo.id, fecha: '2026-05-20', bodegaId: await crearBodega(propietario) },
    renglones: [{ articuloId, cantidad: '100', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);

  await consulta(e.cuenta.empresaId, `${RUTA_DE_CICLOS}/${ciclo.cuerpo.id}/cierre/propuesta`, {
    cuerpo: {},
    tablas: ['cultivos.ciclos', 'cultivos.cierres_de_ciclo'],
  });
});

it('los posibles duplicados de las personas nuevas de una cuadrilla', async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Sop duplicados',
    usuario: 'propietariosopduplicados',
    modulos: ['terceros', 'planilla'],
  });
  const escenario = await prepararPlanilla(cuenta);
  const cuadrillaId = await crearCuadrilla(
    cuenta,
    cuadrillaPropia(escenario, { conceptoDeUnidadesId: null, unidad: null }),
  );
  const jornadaId = await anotarJornada(cuenta, {
    cuadrillaId,
    localidadId: escenario.localidadId,
    fecha: '2026-03-03',
    personas: 1,
  });
  const tablas = ['planilla.trabajadores', 'planilla.jornadas_de_cuadrilla'];

  await consulta(cuenta.empresaId, `${RUTA_DE_DIAS}/posibles-duplicados`, {
    cuerpo: { personas: [personaNueva()] },
    tablas,
  });
  await consulta(cuenta.empresaId, `${RUTA_DE_JORNADAS}/${jornadaId}/posibles-duplicados`, {
    cuerpo: { personas: [{ nit: null, ...personaNueva() }] },
    tablas,
  });
});
