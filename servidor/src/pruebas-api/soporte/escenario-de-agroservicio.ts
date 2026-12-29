/**
 * RECIBO-1: una finca con Contabilidad y Cultivos que compra Q500 de insumo a un agroservicio sin factura electrónica.
 */
import { expect } from 'vitest';
import { crearReferencias } from '../inventarios.soporte.js';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { iniciarContabilidadDeVentas, type RolDeVentas } from './contabilidad-de-ventas.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import { cuerpoDeContrasena, RUTA_DE_CONTRASENAS } from './cuentas-por-pagar-contrasenas.js';
import { proveedorConCredito } from './cuentas-por-pagar.js';
import type { EntornoApi } from './entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './escenario-de-ciclos.js';
import { documentoDePrueba, nitValido, RUTA_DOCUMENTOS } from './escenario-de-documentos.js';
import { crearArticulo, crearBodega, kardexDe } from './escenario-de-kardex.js';
import { viajarA } from './escenario-de-dinero-guardado.js';
import {
  cobrarDeContado,
  MODULOS_PARA_PAGAR_CON_LO_GUARDADO,
  PAGAR_CON_LO_GUARDADO,
  pedidoDePago,
  prepararPagoConLoGuardado,
  type EscenarioDePagoConLoGuardado,
} from './escenario-de-pago-con-lo-guardado.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './escenario-de-parcelas.js';
import { lineaDeInventario, recibir, type EscenarioDeRecepciones } from './escenario-de-recepciones.js';

const DIA_DE_LA_COMPRA = '2026-12-10';
const NOMBRES: Record<string, string> = {
  '10': 'Agroservicio El Surco',
  '11': 'Agroservicio La Cosecha',
  '12': 'Zapata y Hermanos',
};

type Nombre =
  'guardado' | 'paraPagos' | 'proveedores' | 'puente' | 'inventario' | 'enProceso' | 'gasto' | 'iva' | 'variacion';
type Saldos = Record<Nombre, number>;

export interface CompraSinFel {
  proveedorId: string;
  libroId: string;
}

export interface Finca {
  e: EscenarioDePagoConLoGuardado;
  recepciones: EscenarioDeRecepciones;
  cicloId: string;
  rubroId: string;
}

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

async function prepararSiembra(e: EscenarioDePagoConLoGuardado) {
  const { propietario } = e.cuenta;
  const localidadId = await crearLocalidadDePrueba(propietario, 'AGRO-1');
  const tipoId = await tipoDeParcelaDePrueba(propietario);
  const cultivo = await bien(
    propietario.post('/api/cultivos/cultivos', { activo: true, nombre: 'Maíz', clase: 'anual', diasDeCiclo: 120 }),
  );
  const siembra = { cuenta: e.cuenta, localidadId, tipoId, anualId: cultivo.id as string, permanenteId: '' };
  const parcelaId = await crearParcelaSembrable(siembra, { codigo: 'AGRO', uso: 'cultivo_anual' });
  const ciclo = await bien(propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(siembra, parcelaId)));
  const rubro = await bien(propietario.post('/api/cultivos/rubros', { nombre: 'Abonos', orden: 1, activo: true }));
  return { cicloId: ciclo.id as string, rubroId: rubro.id as string };
}

async function prepararBodega(e: EscenarioDePagoConLoGuardado): Promise<EscenarioDeRecepciones> {
  const { propietario } = e.cuenta;
  const concepto = await bien(
    propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
      ...{ nombre: 'Abonos y venenos', tipoPorOmision: 'bien', esProductoAgropecuario: false },
      ...{ esActivoFijo: false, esInventario: true, activo: true },
    }),
  );
  const referencias = await crearReferencias(propietario);
  return {
    cuenta: e.cuenta,
    ...{ proveedorId: '', terceroId: '', conceptoId: concepto.id, combustibleId: '' },
    ...{ referencias, conceptoDeInventarioId: concepto.id as string },
    bodegaId: await crearBodega(propietario),
    articuloId: await crearArticulo(propietario, referencias, { tipoDeInventario: 'materia_prima' }),
  };
}

/** El recibo como lo manda la pantalla: tipo «Recibo (sin FEL)», Inventario encendido y a Cuentas por pagar. */
async function anotarRecibo(
  recepciones: EscenarioDeRecepciones,
  numero: string,
  monto = '500.00',
): Promise<CompraSinFel> {
  const { proveedorId, nitEmisor } = await proveedorConCredito(recepciones, {
    ...{ nombre: NOMBRES[numero.slice(-2)]!, diasDeCredito: 30 },
    nit: `77000${numero.slice(-2)}`,
  });
  return reciboDe(recepciones, { proveedorId, nitEmisor }, { numero, monto });
}

/** Otro recibo de un proveedor que ya existe. */
async function reciboDe(
  recepciones: EscenarioDeRecepciones,
  { proveedorId, nitEmisor }: { proveedorId: string; nitEmisor: string },
  { numero, monto }: { numero: string; monto: string },
): Promise<CompraSinFel> {
  const cuerpo = documentoDePrueba(recepciones, {
    ...{ proveedorId, nitEmisor, tipo: 'recibo', serie: null, numero, autorizacionFel: null },
    ...{ motivoFueraDelLibro: 'sin_fel', datosFiscalesDelProveedor: null },
    ...{ fechaEmision: hoy(), fechaRecepcion: hoy() },
    lineas: [lineaDeInventario(recepciones, monto)],
  });
  const respuesta = await bien(recepciones.cuenta.propietario.post(RUTA_DOCUMENTOS, cuerpo));
  return { proveedorId, libroId: respuesta.documento.id as string };
}

async function cargoDe({ libroId }: CompraSinFel): Promise<{ id: string; total: string; estado: string }> {
  const [fila] = await comoPropietario<{ id: string; total: string; estado: string }>(
    'select id, total::text, estado from cuentas_por_pagar.documentos where documento_id = $1',
    [libroId],
  );
  return fila!;
}

/** «Si pagó en el momento, haga ese mismo día los pasos para pagar con el dinero guardado». */
async function pagarConLoGuardado(dueno: ClienteApi, compra: CompraSinFel): Promise<void> {
  const { id } = await cargoDe(compra);
  const DOCUMENTOS = '/api/cuentas-por-pagar/documentos';
  await bien(dueno.post(`${DOCUMENTOS}/registrar`, { documentos: [{ id }] }));
  await bien(dueno.post(`${DOCUMENTOS}/autorizar`, { ids: [id] }));
  const contrasena = cuerpoDeContrasena(compra.proveedorId, [id], { fechaDePago: '2027-01-15' });
  await bien(dueno.post(RUTA_DE_CONTRASENAS, contrasena));
  await bien(
    dueno.post(PAGAR_CON_LO_GUARDADO, pedidoDePago({ proveedorId: compra.proveedorId, cargoId: id }, '500.00')),
  );
}

const hoy = () => new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' });

async function consultar(finca: Finca, ruta: string): Promise<any> {
  return bien(finca.e.cuenta.propietario.get(ruta));
}

async function recibirCompra(finca: Finca, monto: string, aplicadas: string): Promise<void> {
  const { recepciones, cicloId, rubroId } = finca;
  const { bodegaId, articuloId } = recepciones;
  const { lineas } = await consultar(finca, '/api/inventarios/por-recibir');
  const lineaId = lineas[0].lineaId as string;
  await bien(recibir(recepciones, [{ lineaId, articuloId, cantidad: '10', monto }]));
  if (aplicadas === '0') return;
  const pedido = { cicloId, rubroId, bodegaId, fecha: hoy(), renglones: [{ articuloId, cantidad: aplicadas }] };
  await bien(recepciones.cuenta.propietario.post('/api/cultivos/aplicaciones', pedido));
}

/** «Recíbalo en la bodega. Cuando lo use, anótelo en Cultivos, Aplicaciones». */
async function recibirYAplicar(finca: Finca): Promise<void> {
  const { recepciones, cicloId, rubroId } = finca;
  const { lineas } = await consultar(finca, '/api/inventarios/por-recibir');
  expect(lineas).toEqual([expect.objectContaining({ costo: '500.00' })]);
  const { bodegaId, articuloId } = recepciones;
  const lineaId = lineas[0].lineaId as string;
  await bien(recibir(recepciones, [{ lineaId, articuloId, cantidad: '10', monto: '500.00' }]));
  await bien(
    recepciones.cuenta.propietario.post('/api/cultivos/aplicaciones', {
      ...{ cicloId, rubroId, bodegaId, fecha: hoy() },
      renglones: [{ articuloId, cantidad: '10' }],
    }),
  );
}

/** Los saldos que cambian al comprar; los de ventas y la apertura solo sirven para que haya dinero que guardar. */
async function iniciarContabilidad(e: EscenarioDePagoConLoGuardado) {
  const deVentas = await iniciarContabilidadDeVentas<RolDeVentas>(e.cuenta, [
    ['valores_por_depositar', null],
    ['efectivo_para_pagos', null],
    ['proveedores', null],
    ['puente_de_apertura', null],
    ['ingresos_por_ventas', null],
    ['iva_debito_fiscal', null],
  ]);
  const { propietario } = e.cuenta;
  const mayor = { codigo: '3', nombre: 'Compras', tipo: 'balance', esDeDetalle: false, naturaleza: 'deudora' };
  await bien(propietario.post('/api/contabilidad/cuentas', mayor));
  const enlazada = async (rol: string, cuentaId: string) => {
    await bien(propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId }));
    return cuentaId;
  };
  const deBalance = async (rol: string, codigo: string) =>
    enlazada(rol, await crearCuentaDeDetalle(propietario, { codigo, nombre: rol }));
  const deInventario = async (rol: string, codigo: string) => {
    const cuenta = { codigo, nombre: rol, rubro: 'inventarios', esDeDetalle: true, claseDeFlujo: 'operacion' };
    const creada = await bien(
      propietario.post('/api/contabilidad/cuentas', { ...cuenta, naturaleza: 'deudora', tipo: 'balance' }),
    );
    return enlazada(rol, creada.id as string);
  };
  const gasto = await crearCuentaDeDetalle(propietario, { codigo: '6.1', nombre: 'Gastos', resultados: true });
  return {
    guardado: deVentas.valores_por_depositar,
    paraPagos: deVentas.efectivo_para_pagos,
    proveedores: deVentas.proveedores,
    puente: await deInventario('puente_compras_de_inventario', '3.1'),
    inventario: await deInventario('inventario', '3.2'),
    enProceso: await deBalance('cultivos_en_proceso', '3.3'),
    iva: await deBalance('iva_credito_fiscal', '3.4'),
    gasto: await enlazada('gasto_por_concepto', gasto),
    // El recálculo de una salida a una siembra pasa por aquí antes de volver a «en proceso».
    variacion: await enlazada(
      'variacion_de_produccion_agricola',
      await crearCuentaDeDetalle(propietario, { codigo: '6.2', nombre: 'Variación', resultados: true }),
    ),
  };
}

async function saldosDe(cuentas: Record<Nombre, string>): Promise<Saldos> {
  const nombres = Object.keys(cuentas) as Nombre[];
  const valores = await Promise.all(nombres.map((nombre) => saldoDeLaCuenta(cuentas[nombre])));
  return Object.fromEntries(nombres.map((nombre, i) => [nombre, valores[i]!])) as Saldos;
}

/** Cuánto cambió cada cuenta desde `antes`; las que no cambiaron no salen. */
async function cambioDesde(cuentas: Record<Nombre, string>, antes: Saldos): Promise<Partial<Saldos>> {
  const ahora = await saldosDe(cuentas);
  const cambios = (Object.keys(ahora) as Nombre[]).map((nombre) => [nombre, ahora[nombre] - antes[nombre]] as const);
  return Object.fromEntries(cambios.filter(([, cambio]) => cambio !== 0));
}

/** La finca con Contabilidad iniciada, Q1,000.00 guardados de una venta, su bodega y una siembra de maíz. */
export async function prepararAgroservicio(entorno: EntornoApi) {
  const e = await prepararPagoConLoGuardado(entorno, {
    nombre: 'Agroservicio',
    desde: '2026-12-02',
    modulos: [...MODULOS_PARA_PAGAR_CON_LO_GUARDADO, 'inventarios', 'parcelas', 'cultivos', 'contabilidad'],
  });
  const recepciones = await prepararBodega(e);
  const siembra = await prepararSiembra(e);
  const cuentas = await iniciarContabilidad(e);
  await viajarA(DIA_DE_LA_COMPRA, [e.dueno]);
  await cobrarDeContado(e, 1_000);
  const finca: Finca = { e, recepciones, ...siembra };
  return {
    cicloId: siembra.cicloId,
    anotarRecibo: (numero: string, monto?: string) => anotarRecibo(recepciones, numero, monto),
    /** Otro recibo del mismo proveedor que `compra`; `numero` termina en los mismos dos dígitos (de ellos sale el NIT). */
    otroRecibo: (compra: CompraSinFel, numero: string, monto: string) =>
      reciboDe(
        recepciones,
        { proveedorId: compra.proveedorId, nitEmisor: nitValido(`77000${numero.slice(-2)}`) },
        { numero, monto },
      ),
    /** Recibe las 10 unidades del recibo por `monto` y aplica a la siembra las que se digan. */
    recibirCompra: (monto: string, aplicadas: string) => recibirCompra(finca, monto, aplicadas),
    dueno: e.dueno,
    propietario: e.cuenta.propietario,
    recibirYAplicar: () => recibirYAplicar(finca),
    pagarConLoGuardado: (compra: CompraSinFel) => pagarConLoGuardado(e.dueno, compra),
    documento: cargoDe,
    consultar: (ruta: string) => consultar(finca, ruta),
    porAsignar: () => consultar(finca, '/api/cultivos/por-asignar'),
    existencia: async () =>
      (await kardexDe(e.cuenta.propietario, recepciones.articuloId)).renglones.at(-1) as Record<string, string>,
    saldos: () => saldosDe(cuentas),
    cambioDesde: (antes: Saldos) => cambioDesde(cuentas, antes),
    saldoDe: (nombre: Nombre) => saldoDeLaCuenta(cuentas[nombre]),
    hechosConError: () =>
      comoPropietario(
        `select nombre, error_codigo, error_detalle from contabilidad.hechos where empresa_id = $1 and estado = 'con_error' and nombre <> 'cuentas-por-cobrar.venta_registrada'`,
        [e.cuenta.empresaId],
      ),
    viajar: (fecha: string) => viajarA(fecha, [e.dueno]),
  };
}

export type EscenarioDeAgroservicio = Awaited<ReturnType<typeof prepararAgroservicio>>;
