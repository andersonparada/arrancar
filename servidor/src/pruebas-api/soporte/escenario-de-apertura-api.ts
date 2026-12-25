import { expect } from 'vitest';
import { guardarSaldo } from './apertura-por-api.js';
import { DocumentosPorPagarDePrueba } from './cuentas-por-pagar.js';
import { EscenarioDePagos } from './cuentas-por-pagar-pagar.js';
import type { EntornoApi } from './entorno-api.js';
import { HOY, type EscenarioDeDocumentos } from './escenario-de-documentos.js';
import { enlazarRol, MODULOS_DE_HECHOS, RUTA_DE_PARTIDAS } from './escenario-de-hechos-api.js';

export const RUTA_DE_INICIO = '/api/contabilidad/inicio';
export { RUTA_DE_PARTIDAS };

export interface CuentasDeApertura {
  proveedores: string;
  banco: string;
  puente: string;
  retenciones: string;
  capital: string;
}

/** Bancos, Cuentas por pagar y Contabilidad de una empresa con la fecha de inicio puesta el 1 de enero de 2026. */
export async function empresaConModulosDeApertura(entorno: EntornoApi, usuario: string, modulos = MODULOS_DE_HECHOS) {
  const pagos = await EscenarioDePagos.conModulos({
    entorno,
    usuario,
    fiscal: { agenteDeRetencionIva: 'contribuyente_especial', esAgenteDeRetencionIsr: true },
    modulos,
  });
  const { escenario } = pagos.mundo;
  const carga = await escenario.cuenta.propietario.put(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: '2026-01-01',
  });
  expect(carga.estado).toBe(200);
  return { pagos, escenario, propietario: escenario.cuenta.propietario, empresaId: escenario.cuenta.empresaId };
}

export type EmpresaDeApertura = Awaited<ReturnType<typeof empresaConModulosDeApertura>>;

const detalle = (codigo: string, nombre: string, naturaleza = 'deudora') => ({
  codigo,
  nombre,
  esDeDetalle: true,
  naturaleza,
  tipo: 'balance',
  rubro: 'efectivo',
  claseDeFlujo: 'efectivo',
});

async function crearCuenta(escenario: EscenarioDeDocumentos, cuerpo: Record<string, unknown>): Promise<string> {
  const respuesta = await escenario.cuenta.propietario.post('/api/contabilidad/cuentas', cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** La nomenclatura mínima de la apertura y los enlaces de Proveedores, Bancos, la puente y las retenciones de apertura. */
export async function crearCuentasDeApertura(empresa: EmpresaDeApertura): Promise<CuentasDeApertura> {
  const { escenario, pagos } = empresa;
  await crearCuenta(escenario, { ...detalle('1', 'Activo'), esDeDetalle: false });
  const cuentas = {
    proveedores: await crearCuenta(escenario, detalle('1.1', 'Proveedores', 'acreedora')),
    banco: await crearCuenta(escenario, detalle('1.2', 'Bancos')),
    puente: await crearCuenta(escenario, detalle('1.3', 'Puente de apertura')),
    retenciones: await crearCuenta(escenario, detalle('1.4', 'Retenciones de apertura', 'acreedora')),
    capital: await crearCuenta(escenario, detalle('1.5', 'Capital', 'acreedora')),
  };
  await enlazarRol(escenario, { rol: 'proveedores', llave: null, cuentaId: cuentas.proveedores });
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: pagos.cuentaBancariaId, cuentaId: cuentas.banco });
  await enlazarRol(escenario, { rol: 'puente_de_apertura', llave: null, cuentaId: cuentas.puente });
  await enlazarRol(escenario, { rol: 'retenciones_de_apertura', llave: null, cuentaId: cuentas.retenciones });
  return cuentas;
}

/** Los saldos iniciales: Q1,500.00 en la cuenta bancaria y un proveedor con Q700.00 por pagar y Q50.00 de retenciones. */
export async function cargarSaldosIniciales(empresa: EmpresaDeApertura): Promise<void> {
  const guardado = await guardarSaldo(empresa.propietario, empresa.pagos.cuentaBancariaId, '1500.00');
  expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(200);
  await new DocumentosPorPagarDePrueba(empresa.escenario, HOY).sembrarSaldoInicial({
    fechaEmision: '2025-12-15',
    vencimiento: '2026-01-15',
  });
}

/** Inicia la contabilidad (la máscara de la nomenclatura mínima). */
export async function iniciarContabilidadDeApertura(empresa: EmpresaDeApertura, cambios: Record<string, unknown> = {}) {
  return empresa.propietario.put(RUTA_DE_INICIO, {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
    ...cambios,
  });
}

/** Las partidas de apertura de los módulos que hay (sin las del contador). */
export async function aperturasDeModulos(empresa: EmpresaDeApertura) {
  const lista = await empresa.propietario.get(`${RUTA_DE_PARTIDAS}?tipo=apertura&limite=50`);
  expect(lista.estado).toBe(200);
  return (lista.cuerpo.elementos as Array<{ id: string; origenModulo: string | null; estado: string }>).filter(
    (partida) => partida.origenModulo !== null,
  );
}

/** La partida con sus líneas como las ve el Diario: cuenta, Debe y Haber. */
export async function lineasDe(empresa: EmpresaDeApertura, partidaId: string) {
  const ficha = (await empresa.propietario.get(`${RUTA_DE_PARTIDAS}/${partidaId}`)).cuerpo;
  return (ficha.lineas as Array<{ cuentaCodigo: string; debe: string; haber: string }>).map((l) => [
    l.cuentaCodigo,
    l.debe,
    l.haber,
  ]);
}
