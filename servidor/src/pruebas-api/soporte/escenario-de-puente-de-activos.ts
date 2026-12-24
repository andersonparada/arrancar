/**
 * El escenario de las pruebas de la puente de compras de activos en la apertura (CT-ORI-d): una empresa desde junio de
 * 2025 con la contabilidad desde enero de 2026, sus compras de activos y lo que se hace con ellas antes o después. Cada
 * archivo llama una sola vez a `instalarDestinoFalso`.
 */
import { expect, vi } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { configurarEmpresa } from './escenario-de-documentos.js';
import {
  asignacionNueva,
  capitalizar,
  lineaDeActivo,
  prepararBandeja,
  registrarDocumento,
  RUTA_BANDEJA,
  type EscenarioDeBandeja,
} from './escenario-de-bandeja-de-activos.js';

export const INICIO = '2026-01-01';
export const CORTE = '2025-12-31';
export const DICIEMBRE = '2025-12-15T18:00:00.000Z';
const CONTABILIDAD = '/api/contabilidad';

type Nombre =
  | 'puente'
  | 'iva'
  | 'ivaNoAcreditable'
  | 'proveedores'
  | 'apertura'
  | 'activo'
  | 'obra'
  | 'acumulada'
  | 'transitoria'
  | 'gasto';

export interface EmpresaDePuente {
  e: EscenarioDeBandeja;
  cuentas: Record<Nombre, string>;
  /** La compra de diciembre registrada antes de iniciar la contabilidad (salvo `sinCompraPrevia`). */
  lineaPrevia: string;
  /** La causa al descartar: solo una compra anterior al inicio de la empresa la pide (CT-ORI-g). */
  causa?: 'gasto' | 'saldos_iniciales';
  /** El gasto de lo que se descarta o va a un bien de control. */
  conceptoDeGastoId: string;
}

export const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

async function crearConceptoDeGasto({ cuenta }: EscenarioDeBandeja): Promise<string> {
  const creado = await cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Gasto menor', tipoPorOmision: 'bien', activo: true },
    ...{ esProductoAgropecuario: false, esActivoFijo: false },
  });
  exigir(creado, 201);
  return creado.cuerpo.id as string;
}

async function crearCuentas(e: EscenarioDeBandeja): Promise<Record<Nombre, string>> {
  const { propietario } = e.cuenta;
  for (const [codigo, nombre, tipo] of [
    ['1', 'Activo', 'balance'],
    ['2', 'Gastos', 'resultados'],
  ]) {
    const mayor = { codigo, nombre, tipo, esDeDetalle: false, naturaleza: 'deudora' };
    exigir(await propietario.post(`${CONTABILIDAD}/cuentas`, mayor), 201);
  }
  const balance = (codigo: string, nombre: string) => crearCuentaDeDetalle(propietario, { codigo, nombre });
  return {
    puente: await crearCuentaDeDetalle(propietario, {
      ...{ codigo: '1.1', nombre: 'Puente de compras de activos' },
      rubro: 'otros_activos',
    }),
    iva: await balance('1.2', 'IVA crédito'),
    ivaNoAcreditable: await crearCuentaDeDetalle(propietario, { codigo: '2.1', nombre: 'IVA gasto', resultados: true }),
    proveedores: await balance('1.3', 'Proveedores'),
    apertura: await balance('1.4', 'Puente de apertura'),
    activo: await balance('1.5', 'Vehículos'),
    obra: await balance('1.6', 'Construcciones en curso'),
    acumulada: await balance('1.7', 'Depreciación acumulada'),
    transitoria: await balance('1.8', 'Apertura por regularizar'),
    gasto: await crearCuentaDeDetalle(propietario, { codigo: '2.2', nombre: 'Gasto descartado', resultados: true }),
  };
}

export async function enlazar(
  { e }: EmpresaDePuente,
  rol: string,
  { cuentaId, llave = null }: { cuentaId: string; llave?: string | null },
) {
  exigir(await e.cuenta.propietario.put(`${CONTABILIDAD}/enlaces/${rol}`, { llave, cuentaId }));
}

async function enlazarTodo(empresa: EmpresaDePuente): Promise<void> {
  const { cuentas, e } = empresa;
  await enlazar(empresa, 'iva_credito_fiscal', { cuentaId: cuentas.iva });
  await enlazar(empresa, 'proveedores', { cuentaId: cuentas.proveedores });
  await enlazar(empresa, 'puente_de_apertura', { cuentaId: cuentas.apertura });
  await enlazar(empresa, 'activo_fijo', { cuentaId: cuentas.activo, llave: e.claseVehiculosId });
  await enlazar(empresa, 'construcciones_en_curso', { cuentaId: cuentas.obra });
  await enlazar(empresa, 'depreciacion_acumulada', { cuentaId: cuentas.acumulada, llave: e.claseVehiculosId });
  await enlazar(empresa, 'apertura_por_regularizar', { cuentaId: cuentas.transitoria });
  await enlazar(empresa, 'gasto_por_concepto', { cuentaId: cuentas.gasto });
}

interface OpcionesDePuente {
  regimenIva?: string;
  sinPuente?: boolean;
  /** Sin compras ni saldos, la contabilidad arma las aperturas sola al iniciar. */
  sinCompraPrevia?: boolean;
  /** La empresa y la contabilidad empiezan el mismo día (`desde_la_carga`), con la carga abierta y sin compra previa. */
  desdeLaCarga?: boolean;
  /**
   * La contabilidad desde esta fecha (por omisión `INICIO`), con la empresa desde junio del año anterior y la compra previa
   * el 10 de diciembre anterior.
   */
  inicioContable?: string;
  /** Módulos activos además de Contabilidad. */
  modulos?: string[];
}

/**
 * Fija el inicio de la empresa antes de iniciar la contabilidad: desde junio del año anterior con la carga cerrada y la
 * compra previa o, `desdeLaCarga`, desde el día del inicio contable y con la carga abierta.
 */
async function fijarLosInicios(e: EscenarioDeBandeja, opciones: OpcionesDePuente) {
  const { desdeLaCarga, sinCompraPrevia, inicioContable = INICIO } = opciones;
  const anterior = Number(inicioContable.slice(0, 4)) - 1;
  await fijarElInicioDeLaEmpresa(e.cuenta, desdeLaCarga ? inicioContable : `${anterior}-06-01`);
  if (desdeLaCarga) return { caso: 'desde_la_carga', fecha: inicioContable, lineaPrevia: '' };
  const carga = `/api/empresas/${e.cuenta.empresaId}/carga-inicial/cerrar`;
  exigir(await e.cuenta.propietario.post(carga, { motivo: 'Sin saldos que cargar' }));
  const lineaPrevia = sinCompraPrevia ? '' : (await comprar({ e }, { fecha: `${anterior}-12-10` })).lineaId;
  return { caso: 'posterior', fecha: inicioContable, lineaPrevia };
}

/**
 * La empresa con la contabilidad iniciada y sus enlaces; con `sinPuente`, sin el de la puente. La compra previa lleva la
 * puente a la apertura, así que las aperturas quedan sin armar (faltaban los enlaces al iniciar).
 */
export async function prepararPuente(
  entorno: EntornoApi,
  usuario: string,
  opciones: OpcionesDePuente = {},
): Promise<EmpresaDePuente> {
  const { regimenIva = 'general', sinPuente = false, modulos = [] } = opciones;
  const e = await prepararBandeja(entorno, usuario, ['contabilidad', ...modulos]);
  const isr = regimenIva === 'general' ? { regimenIsr: 'utilidades' } : { esAgenteDeRetencionIsr: false };
  await configurarEmpresa(e.cuenta, { regimenIva, agenteDeRetencionIva: 'ninguno', ...isr });
  const { caso, fecha, lineaPrevia } = await fijarLosInicios(e, opciones);
  const inicio = { fecha, caso, mascara: '9.9.99.99' };
  exigir(await e.cuenta.propietario.put(`${CONTABILIDAD}/inicio`, inicio));
  const causa = opciones.desdeLaCarga ? ('gasto' as const) : undefined;
  const conceptoDeGastoId = await crearConceptoDeGasto(e);
  const empresa = { e, cuentas: await crearCuentas(e), lineaPrevia, causa, conceptoDeGastoId };
  await enlazarTodo(empresa);
  if (!sinPuente) await enlazar(empresa, 'puente_compras_de_activos', { cuentaId: empresa.cuentas.puente });
  return empresa;
}

/** Hace algo con el reloj de la aplicación en ese instante. */
export async function enElInstante<T>(instante: string | undefined, hacer: () => Promise<T>): Promise<T> {
  if (!instante) return hacer();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(instante) });
  try {
    return await hacer();
  } finally {
    vi.useRealTimers();
  }
}

/** Una factura de una línea de activo fijo; recibida el día en que se emitió. */
export async function comprar({ e }: Pick<EmpresaDePuente, 'e'>, { total = '11200.00', fecha = '2025-12-10' } = {}) {
  const fechas = { fechaEmision: fecha, fechaRecepcion: fecha };
  const lineas = [lineaDeActivo(e, total)];
  const { documentoId, lineaIds } = await registrarDocumento(e, { ...fechas, lineas });
  return { documentoId, lineaId: lineaIds[0]! };
}

export async function notaDeCredito(
  { e }: EmpresaDePuente,
  facturaId: string,
  { total = '2240.00', fecha = '2025-12-12', marcada = true } = {},
) {
  const { lineaIds } = await registrarDocumento(e, {
    ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: facturaId },
    ...{ fechaEmision: fecha, fechaRecepcion: fecha },
    lineas: [lineaDeActivo(e, total, { esActivoFijo: marcada })],
  });
  return lineaIds[0]!;
}

interface Capitalizacion {
  lineaId: string;
  monto: string;
  instante?: string;
  activoId?: string;
  tipoDeRegistro?: 'bien_de_control';
}

/** Capitaliza la línea en un activo nuevo (o en `activoId`) como si fuera ese instante; devuelve el activo y el costo. */
export async function capitalizarLinea({ e, conceptoDeGastoId }: EmpresaDePuente, datos: Capitalizacion) {
  const { lineaId, monto, instante, activoId, tipoDeRegistro } = datos;
  const extra = tipoDeRegistro ? { tipoDeRegistro } : {};
  // Un bien de control es gasto: dice a qué concepto va.
  const gasto = tipoDeRegistro ? { conceptoDeGastoId } : {};
  const asignacion = activoId
    ? { lineaId, monto, activoId }
    : { ...asignacionNueva(e, { lineaId, monto, ...extra }), ...gasto };
  exigir(await enElInstante(instante, () => capitalizar(e, [asignacion])), 201);
  if (instante) await fechar('costos', { lineaId, instante });
  const [costo] = await comoPropietario<{ id: string; activo_id: string }>(
    `select id, activo_id from activos_fijos.costos where linea_de_documento_id = $1 order by creado_en desc limit 1`,
    [lineaId],
  );
  return { costoId: costo!.id, activoId: costo!.activo_id };
}

/** Las marcas de tiempo de la base las pone PostgreSQL: se mueven al instante de la prueba. */
async function fechar(
  tabla: 'costos' | 'descartes_de_lineas',
  { lineaId, instante }: { lineaId: string; instante: string },
): Promise<void> {
  await comoPropietario(`update activos_fijos.${tabla} set creado_en = $2 where linea_de_documento_id = $1`, [
    lineaId,
    instante,
  ]);
}

export async function descartar(
  { e, causa, conceptoDeGastoId }: EmpresaDePuente,
  lineaId: string,
  instante?: string,
): Promise<void> {
  const ruta = `${RUTA_BANDEJA}/${lineaId}/descartar`;
  // Lo que ya está en los saldos iniciales no va a ningún concepto de gasto.
  const concepto = causa === 'saldos_iniciales' ? undefined : conceptoDeGastoId;
  const pedido = { motivo: 'Era gasto', causa, conceptoDeGastoId: concepto };
  exigir(await enElInstante(instante, () => e.cuenta.propietario.post(ruta, pedido)));
  if (instante) await fechar('descartes_de_lineas', { lineaId, instante });
}

export const devolver = ({ e }: EmpresaDePuente, lineaId: string, instante?: string) =>
  enElInstante(instante, () => e.cuenta.propietario.post(`${RUTA_BANDEJA}/${lineaId}/devolver`));

export async function anularCosto({ e }: EmpresaDePuente, costoId: string): Promise<void> {
  exigir(await e.cuenta.propietario.post(`/api/activos-fijos/costos/${costoId}/anular`, { motivo: 'Mal' }));
}

export async function vistaPrevia({ e }: EmpresaDePuente) {
  const vista = await e.cuenta.propietario.get(`${CONTABILIDAD}/inicio/vista-previa-de-aperturas?fecha=${INICIO}`);
  exigir(vista);
  return vista.cuerpo.modulos.find((m: { modulo: string }) => m.modulo === 'activos-fijos') as
    { desglose: Array<{ rol: string; total: string }>; pendientes: string[] } | undefined;
}

/** La línea de la puente en la vista previa, en centavos (0 si no hay). */
export async function puenteEnLaPrevia(empresa: EmpresaDePuente): Promise<number> {
  const linea = (await vistaPrevia(empresa))?.desglose.find(({ rol }) => rol === 'puente_compras_de_activos');
  return Math.round(Number(linea?.total ?? 0) * 100);
}

/** El saldo deudor de la puente en el mayor, en centavos. */
export const puente = ({ cuentas }: EmpresaDePuente) => saldoDeLaCuenta(cuentas.puente);

/** Cuánto cambió la puente del mayor al hacer algo. */
export async function cambioDeLaPuente(empresa: EmpresaDePuente, hacer: () => Promise<unknown>): Promise<number> {
  const antes = await puente(empresa);
  await hacer();
  return (await puente(empresa)) - antes;
}

export const carga = ({ e }: EmpresaDePuente, accion: 'cerrar' | 'reabrir') =>
  e.cuenta.propietario.post(`/api/empresas/${e.cuenta.empresaId}/carga-inicial/${accion}`, { motivo: 'Prueba' });

export const armar = ({ e }: EmpresaDePuente) => e.cuenta.propietario.post(`${CONTABILIDAD}/inicio/aperturas`, null);

/** Las cuentas de ajustes de ejercicios anteriores y de recuperación de costos, enlazadas. */
export async function enlazarAjustesYRecuperacion(empresa: EmpresaDePuente) {
  const { propietario } = empresa.e.cuenta;
  const cuenta = (codigo: string, nombre: string, naturaleza: 'deudora' | 'acreedora') =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, naturaleza, resultados: true });
  const ajustes = await cuenta('2.3', 'Ajustes de ejercicios anteriores', 'deudora');
  const recuperacion = await cuenta('2.4', 'Recuperación de costos', 'acreedora');
  await enlazar(empresa, 'ajustes_de_ejercicios_anteriores', { cuentaId: ajustes });
  await enlazar(empresa, 'otros_ingresos', { cuentaId: recuperacion });
  return { ajustes, recuperacion };
}

/** Debe menos Haber de la cuenta en las partidas contabilizadas de un ejercicio, en centavos. */
export async function saldoDelEjercicio(cuentaId: string, ejercicio: number): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.ejercicio = $2`,
    [cuentaId, ejercicio],
  );
  return Number(fila!.saldo);
}
