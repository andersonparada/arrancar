import { afterAll, beforeAll, expect } from 'vitest';
import { moduloContabilidad } from '../../modulos/contabilidad/modulo.js';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { consultar } from './escenario-de-documentos.js';
import type { EscenarioDeEstados } from './escenario-de-estados-api.js';
import { prepararEmpresaPorCerrar } from './escenario-despues-del-cierre.js';
import { cerrarMes } from './escenario-de-cierre-mensual.js';

export const RUTA_DE_EJERCICIOS = '/api/contabilidad/ejercicios';

/**
 * Los permisos del año están en preparación hasta que existan sus pantallas (CA-11): mientras dura el archivo de pruebas
 * se publican, para ejercer las rutas como las verá la empresa.
 */
export function publicarPermisosDelEjercicio(publicado = true): void {
  for (const permiso of moduloContabilidad.permisos) {
    if (permiso.clave.startsWith('contabilidad.ejercicios.')) permiso.enPreparacion = !publicado;
  }
}

export function conPermisosDelEjercicio(): void {
  beforeAll(() => publicarPermisosDelEjercicio());
  afterAll(() => publicarPermisosDelEjercicio(false));
}

export const revisarAnio = async (cliente: ClienteApi, ejercicio: number) => {
  const respuesta = await cliente.post(`${RUTA_DE_EJERCICIOS}/${ejercicio}/cierre/revision`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

/** Revisa y cierra el año con la huella que vio. */
export async function cerrarAnio(cliente: ClienteApi, ejercicio: number, motivo = 'Revisado con el contador') {
  const { huella } = await revisarAnio(cliente, ejercicio);
  return cliente.post(`${RUTA_DE_EJERCICIOS}/${ejercicio}/cerrar`, { huella, motivo });
}

export async function enlazar(escenario: EscenarioDeEstados, rol: string, codigo: string): Promise<void> {
  const enlace = await escenario.cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, {
    llave: null,
    cuentaId: escenario.cuentas[codigo],
  });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
}

/** Propietario individual del régimen primario: sin ISR aparte y con retiros del dueño. */
export const registrarDatosFiscales = (empresaId: string) =>
  consultar(
    `insert into libro_de_compras.datos_fiscales_de_empresa (empresa_id, tipo_de_persona, regimen_iva, regimen_isr)
     values ($1, 'individual', 'primario_pecuario', null)`,
    [empresaId],
  );

export async function cerrarLosMeses(cliente: ClienteApi): Promise<void> {
  for (let mes = 1; mes <= 12; mes += 1) {
    const cierre = await cerrarMes(cliente, mes, { motivo: 'Cierre de la prueba' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }
}

/**
 * La empresa de los estados (utilidad de Q21,000 y retiros de Q8,000 en 2026) como individual, con la apertura armada y
 * los enlaces del cierre, salvo el de capital; los meses siguen abiertos.
 */
export async function prepararAnioPorCerrar(entorno: EntornoApi, usuario: string): Promise<EscenarioDeEstados> {
  const escenario = await prepararEmpresaPorCerrar(entorno, usuario);
  await registrarDatosFiscales(escenario.cuenta.empresaId);
  await enlazar(escenario, 'resultado_del_ejercicio', '3.2');
  await enlazar(escenario, 'resultados_acumulados', '3.3');
  await enlazar(escenario, 'ajustes_de_ejercicios_anteriores', '3.3');
  await enlazar(escenario, 'retiros_del_propietario', '3.4');
  const carga = await escenario.cuenta.propietario.post(
    `/api/empresas/${escenario.cuenta.empresaId}/carga-inicial/cerrar`,
    { motivo: 'Lista' },
  );
  expect(carga.estado, JSON.stringify(carga.cuerpo)).toBe(200);
  return escenario;
}
