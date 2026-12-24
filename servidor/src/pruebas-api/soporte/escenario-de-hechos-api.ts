import { expect } from 'vitest';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './cuentas-por-pagar.js';
import type { EntornoApi } from './entorno-api.js';
import { prepararEscenario, type EscenarioDeDocumentos } from './escenario-de-documentos.js';

export const MODULOS_DE_HECHOS = [...MODULOS_DE_CUENTAS_POR_PAGAR, 'contabilidad'];
export const RUTA_DE_HECHOS = '/api/contabilidad/hechos';
export const RUTA_DE_PARTIDAS = '/api/contabilidad/partidas';
export const ORIGEN_DE_DOCUMENTOS = 'libro-de-compras.documentos';

export interface EscenarioDeHechos extends EscenarioDeDocumentos {
  cuentas: Record<'proveedores' | 'iva' | 'gasto' | 'retenciones', string>;
}

const nueva = (codigo: string, nombre: string, resultados = false) => ({
  codigo,
  nombre,
  esDeDetalle: true,
  naturaleza: 'deudora',
  tipo: resultados ? 'resultados' : 'balance',
  rubro: resultados ? 'gastos_de_administracion' : 'efectivo',
  claseDeFlujo: resultados ? 'operacion' : 'efectivo',
});

async function crearCuenta(escenario: EscenarioDeDocumentos, cuerpo: Record<string, unknown>): Promise<string> {
  const respuesta = await escenario.cuenta.propietario.post('/api/contabilidad/cuentas', cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** Libro de compras y Cuentas por pagar con la contabilidad iniciada el 1 de enero de 2026, cuatro cuentas y sus enlaces. */
export async function prepararEscenarioDeHechos(entorno: EntornoApi, usuario: string): Promise<EscenarioDeHechos> {
  const escenario = await prepararEscenario(entorno, usuario, MODULOS_DE_HECHOS);
  const carga = await escenario.cuenta.propietario.put(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: '2026-01-01',
  });
  expect(carga.estado).toBe(200);
  return { ...escenario, cuentas: await iniciarContabilidad(escenario) };
}

/** Inicia la contabilidad de la empresa en `fecha`, crea las cuentas de estas pruebas y las enlaza. */
export async function iniciarContabilidad(
  escenario: EscenarioDeDocumentos,
  fecha = '2026-01-01',
  caso = 'desde_la_carga',
): Promise<EscenarioDeHechos['cuentas']> {
  const { propietario } = escenario.cuenta;
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    fecha,
    caso,
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const balance = { esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' };
  await crearCuenta(escenario, { codigo: '1', nombre: 'Activo', ...balance });
  await crearCuenta(escenario, { codigo: '2', nombre: 'Gastos', ...balance, tipo: 'resultados' });
  const cuentas = {
    proveedores: await crearCuenta(escenario, nueva('1.1', 'Proveedores')),
    iva: await crearCuenta(escenario, nueva('1.2', 'IVA crédito fiscal')),
    gasto: await crearCuenta(escenario, nueva('2.1', 'Gasto de medicinas', true)),
    retenciones: await crearCuenta(escenario, nueva('1.3', 'Retenciones por pagar')),
  };
  const enlazar = (rol: string, llave: string | null, cuentaId: string) =>
    enlazarRol(escenario, { rol, llave, cuentaId });
  await enlazar('proveedores', null, cuentas.proveedores);
  await enlazar('iva_credito_fiscal', null, cuentas.iva);
  await enlazar('gasto_por_concepto', escenario.conceptoId, cuentas.gasto);
  await enlazar('retencion_por_pagar', null, cuentas.retenciones);
  return cuentas;
}

/** Enlaza un rol a una cuenta (con la llave que lleve) por la API. */
export async function enlazarRol(
  escenario: EscenarioDeDocumentos,
  enlace: { rol: string; llave: string | null; cuentaId: string },
): Promise<void> {
  const { rol, ...cuerpo } = enlace;
  const respuesta = await escenario.cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}
