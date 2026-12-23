/**
 * Una cuenta con Libro de compras, Inventarios y Contabilidad iniciada, con las cuentas y los enlaces que usan las
 * reglas de Inventarios, para las pruebas de punta a punta de sus partidas (CT-INV).
 */
import { expect } from 'vitest';
import { crearReferencias } from '../inventarios.soporte.js';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import type { EntornoApi } from './entorno-api.js';
import { configurarEmpresa, instalarDestinoFalso, prepararEscenario } from './escenario-de-documentos.js';
import { crearArticulo, crearBodega } from './escenario-de-kardex.js';
import type { EscenarioDeRecepciones } from './escenario-de-recepciones.js';

type Definicion = [rubro: string, codigo: string, nombre: string, rol: string | null];

/** Cada cuenta con su rubro y el rol que la usa (`null`: se enlaza en la prueba). */
const CUENTAS = {
  inventario: ['inventarios', '1.1', 'Inventario de mercadería', 'inventario'],
  puente: ['inventarios', '1.2', 'Compras de inventario', 'puente_compras_de_inventario'],
  iva: ['efectivo', '1.3', 'IVA crédito', 'iva_credito_fiscal'],
  proveedores: ['efectivo', '1.4', 'Proveedores', 'proveedores'],
  apertura: ['efectivo', '1.5', 'Apertura por regularizar', 'apertura_por_regularizar'],
  estimacion: ['inventarios', '1.6', 'Estimación de deterioro', 'estimacion_de_deterioro_de_inventarios'],
  construcciones: ['propiedad_planta_y_equipo', '1.7', 'Obras en proceso', 'construcciones_en_curso'],
  gasto: ['gastos_de_administracion', '6.1', 'Gastos varios', 'gasto_por_concepto'],
  costo: ['costo_de_ventas', '6.2', 'Costo de ventas', 'costo_de_ventas'],
  faltantes: ['gastos_de_administracion', '6.3', 'Faltantes', 'faltantes_de_inventario'],
  noDeducible: ['gastos_de_administracion', '6.4', 'Pérdidas no deducibles', 'perdidas_no_deducibles'],
  deterioro: ['gastos_de_administracion', '6.5', 'Deterioro de inventarios', 'deterioro_de_inventarios'],
  ingresos: ['otros_ingresos', '6.6', 'Otros ingresos', 'otros_ingresos'],
} satisfies Record<string, Definicion>;

export type NombreDeCuenta = keyof typeof CUENTAS;
export type Cuentas = Record<NombreDeCuenta, string>;

const DE_RESULTADOS = new Set(['gastos_de_administracion', 'costo_de_ventas', 'otros_ingresos']);

export const enlazar = (cliente: ClienteApi, rol: string, enlace: { cuentaId: string; llave?: string | null }) =>
  cliente.put(`/api/contabilidad/enlaces/${rol}`, { llave: null, ...enlace });

async function crearCuenta(cliente: ClienteApi, [rubro, codigo, nombre]: Definicion): Promise<string> {
  const resultados = DE_RESULTADOS.has(rubro);
  if (rubro === 'efectivo') return crearCuentaDeDetalle(cliente, { codigo, nombre });
  const respuesta = await cliente.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre, rubro, esDeDetalle: true, claseDeFlujo: 'operacion' },
    naturaleza: rubro === 'otros_ingresos' ? 'acreedora' : 'deudora',
    tipo: resultados ? 'resultados' : 'balance',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

export async function prepararCuentas(cliente: ClienteApi): Promise<Cuentas> {
  const raiz = { esDeDetalle: false, naturaleza: 'deudora' };
  await cliente.post('/api/contabilidad/cuentas', { codigo: '1', nombre: 'Activo', ...raiz, tipo: 'balance' });
  await cliente.post('/api/contabilidad/cuentas', { codigo: '6', nombre: 'Gastos', ...raiz, tipo: 'resultados' });
  const cuentas = {} as Cuentas;
  for (const [nombre, definicion] of Object.entries(CUENTAS) as Array<[NombreDeCuenta, Definicion]>) {
    cuentas[nombre] = await crearCuenta(cliente, definicion);
    const respuesta = await enlazar(cliente, definicion[3]!, { cuentaId: cuentas[nombre] });
    expect(respuesta.estado, `${definicion[3]}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
  }
  return cuentas;
}

async function prepararInventario(e: EscenarioDeRecepciones): Promise<void> {
  const { propietario } = e.cuenta;
  const concepto = await propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Mercadería', tipoPorOmision: 'bien', esProductoAgropecuario: false, esActivoFijo: false },
    ...{ esInventario: true, activo: true },
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  e.referencias = await crearReferencias(propietario);
  e.conceptoDeInventarioId = concepto.cuerpo.id;
  e.bodegaId = await crearBodega(propietario);
  e.articuloId = await crearArticulo(propietario, e.referencias);
}

/** Cuándo y cómo empieza la contabilidad; la empresa opera desde `inicioDeLaEmpresa`. */
export interface OpcionesDeHechosDeInventarios {
  modulosExtra?: string[];
  inicio?: { fecha: string; caso: 'desde_la_carga' | 'posterior' };
  /** Desde cuándo opera la empresa (1 de enero de 2026 por omisión). */
  inicioDeLaEmpresa?: string;
  /** Lo que pasa con la empresa ya armada y la contabilidad todavía sin iniciar. */
  antesDeIniciar?: (e: EscenarioDeRecepciones) => Promise<void>;
}

async function iniciarContabilidad(
  e: EscenarioDeRecepciones,
  inicioContable: NonNullable<OpcionesDeHechosDeInventarios['inicio']>,
): Promise<void> {
  const inicio = await e.cuenta.propietario.put('/api/contabilidad/inicio', {
    ...{ ...inicioContable, mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
}

export interface EscenarioDeHechosDeInventarios {
  e: EscenarioDeRecepciones;
  propietario: ClienteApi;
  cuentas: Cuentas;
  saldo: (cuenta: NombreDeCuenta) => Promise<number>;
  /** Lo que cambió cada cuenta pedida al hacer `trabajo`. */
  cambios: (nombres: NombreDeCuenta[], trabajo: () => Promise<unknown>) => Promise<number[]>;
  hechosConError: () => Promise<Array<{ nombre: string; error_codigo: string }>>;
}

export async function prepararHechosDeInventarios(
  entorno: EntornoApi,
  nombre: string,
  opciones: OpcionesDeHechosDeInventarios = {},
): Promise<EscenarioDeHechosDeInventarios> {
  const { modulosExtra = [], antesDeIniciar, inicioDeLaEmpresa = '2026-01-01' } = opciones;
  const { inicio = { fecha: inicioDeLaEmpresa, caso: 'desde_la_carga' } } = opciones;
  instalarDestinoFalso();
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'contabilidad', ...modulosExtra];
  const e = (await prepararEscenario(entorno, nombre, modulos)) as EscenarioDeRecepciones;
  await configurarEmpresa(e.cuenta, {
    regimenIva: 'general',
    regimenIsr: 'utilidades',
    agenteDeRetencionIva: 'ninguno',
  });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await fijarElInicioDeLaEmpresa(e.cuenta, inicioDeLaEmpresa);
  await prepararInventario(e);
  await antesDeIniciar?.(e);
  await iniciarContabilidad(e, inicio);
  const { propietario } = e.cuenta;
  const cuentas = await prepararCuentas(propietario);
  const saldo = (cuenta: NombreDeCuenta) => saldoDeLaCuenta(cuentas[cuenta]);
  return {
    e,
    propietario,
    cuentas,
    saldo,
    cambios: async (nombres, trabajo) => {
      const antes = await Promise.all(nombres.map(saldo));
      await trabajo();
      const despues = await Promise.all(nombres.map(saldo));
      return despues.map((valor, indice) => valor - antes[indice]!);
    },
    hechosConError: () =>
      comoPropietario(
        `select nombre, error_codigo from contabilidad.hechos where empresa_id = $1 and estado = 'con_error'`,
        [e.cuenta.empresaId],
      ),
  };
}
