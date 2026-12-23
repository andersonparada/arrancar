/**
 * Ventas con Inventarios y Contabilidad en marcha, con las cuentas que usan las partidas de una venta anulada que se
 * reclasifica (VCJ-4j). Los faltantes con soporte y la muestra llevan cuenta propia: así se prueba su llave.
 */
import { expect } from 'vitest';
import {
  anular,
  articuloALaVenta,
  darPermiso,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { fijarRegimenDeIva } from './soporte/escenario-de-ajustes.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { enlazar, prepararCuentas, type Cuentas } from './soporte/escenario-de-hechos-de-inventarios.js';

/** El primer día del año en curso: los meses se cierran en orden desde ahí. */
const INICIO = `${HOY.slice(0, 4)}-01-01`;

export type CuentasDeLaVentaAnulada = Cuentas & Record<'retiros' | 'donaciones' | 'muestras' | 'conSoporte', string>;

export interface EscenarioContable {
  e: EscenarioConDescarga;
  cuentas: CuentasDeLaVentaAnulada;
}

type Propia = { codigo: string; rol: string; rubro: string; llave?: string };

async function cuentaEnlazada(e: EscenarioConDescarga, { codigo, rol, rubro, llave }: Propia): Promise<string> {
  const { propietario } = e.cuenta;
  const creada = await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre: llave ?? rol, rubro, esDeDetalle: true, claseDeFlujo: 'operacion', naturaleza: 'deudora' },
    tipo: rubro === 'capital' ? 'balance' : 'resultados',
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const cuentaId = creada.cuerpo.id as string;
  const enlace = await enlazar(propietario, rol, { cuentaId, llave: llave ?? null });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  return cuentaId;
}

async function prepararLasCuentas(e: EscenarioConDescarga): Promise<CuentasDeLaVentaAnulada> {
  const base = await prepararCuentas(e.cuenta.propietario);
  const gasto = 'gastos_de_administracion';
  const donaciones = 'donaciones_y_muestras';
  return {
    ...base,
    retiros: await cuentaEnlazada(e, { codigo: '1.8', rol: 'retiros_del_propietario', rubro: 'capital' }),
    donaciones: await cuentaEnlazada(e, { codigo: '6.7', rol: donaciones, rubro: gasto }),
    muestras: await cuentaEnlazada(e, { codigo: '6.8', rol: donaciones, rubro: gasto, llave: 'muestra' }),
    conSoporte: await cuentaEnlazada(e, {
      ...{ codigo: '6.9', rol: 'faltantes_de_inventario', rubro: gasto, llave: 'con_soporte' },
    }),
  };
}

export async function prepararVentasContables(entorno: EntornoApi, nombre: string): Promise<EscenarioContable> {
  const e = await prepararDescarga(entorno, nombre, ['contabilidad']);
  await fijarRegimenDeIva(e, 'general');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await fijarElInicioDeLaEmpresa(e.cuenta, INICIO);
  const inicio = await e.cuenta.propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: INICIO, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const cuentas = await prepararLasCuentas(e);
  for (const permiso of ['inventarios.ajustes.aprobar', 'inventarios.salidas-especiales.crear']) {
    await darPermiso(e, e.encargadoId, permiso);
  }
  return { e, cuentas };
}

/** Una venta de dos unidades (costo Q4.00) anulada con lo que se diga que pasó con la mercadería. */
export async function anulada(e: EscenarioConDescarga, mercaderia: Record<string, unknown>) {
  const { articuloId, productoId } = await articuloALaVenta(e, 10);
  const vendida = await vender(e, [productoId], { motivoDeControl: 'pendiente_de_fel' });
  expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
  const venta = vendida.cuerpo;
  const respuesta = await anular(e, venta, { mercaderia });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return { articuloId, venta, documento: respuesta.cuerpo.documentosDeInventario[0] };
}

export interface LineaContable {
  partidaId: string;
  cuentaId: string;
  debe: number;
  haber: number;
}

/** Las líneas (en centavos) de las partidas contabilizadas que nacieron de un documento de Inventarios. */
export async function lineasDelDocumento(documento: {
  documentoId: string;
  ajusteId: string | null;
}): Promise<LineaContable[]> {
  const origenes = [documento.documentoId, documento.ajusteId].filter(Boolean);
  return comoPropietario<LineaContable>(
    `select p.id as "partidaId", l.cuenta_id as "cuentaId", round(l.debe * 100)::int as debe,
            round(l.haber * 100)::int as haber
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where p.origen_documento_id = any($1::uuid[]) and p.estado = 'contabilizada'
      order by l.debe desc`,
    [origenes],
  );
}

/** Una partida de dos líneas: el monto al Debe de una cuenta y al Haber de otra. */
export const partida = (debe: string, haber: string, centavos: number) => [
  expect.objectContaining({ cuentaId: debe, debe: centavos, haber: 0 }),
  expect.objectContaining({ cuentaId: haber, debe: 0, haber: centavos }),
];
