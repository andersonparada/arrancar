/**
 * Lo que las pruebas de la fecha de inicio con costos de Cultivos (CU-9d) usan sobre el escenario de costos: labores,
 * el cambio de la fecha y lo que la apertura lleva del cultivo.
 */
import { expect } from 'vitest';
import { RUTA_DE_CICLOS } from './escenario-de-ciclos.js';
import { propietarioDe } from './escenario-de-asignaciones.js';
import { mediador, preguntarACultivos } from './escenario-de-carga-inicial-de-cultivos.js';
import { INICIO_CON_COSTOS, type EscenarioDeCostos } from './escenario-de-costos-con-saldo.js';
import { fijarFechaDeInicio } from './escenario-de-saldos-de-activos.js';
import type { EntornoApi } from './entorno-api.js';

export const cambiarFecha = (s: EscenarioDeCostos, fecha: string) => fijarFechaDeInicio(s.e.siembras.cuenta, fecha);

/** Pone la tarifa del jornal (Q100.00) y crea un tipo de labor del rubro; devuelve su id. */
export async function prepararLabores(entorno: EntornoApi, s: EscenarioDeCostos, rubroId: string): Promise<string> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: s.e.siembras.cuenta.empresaId });
  const tarifa = await entorno.soporte.put('/api/configuracion/cultivos.jornales.tarifa_diaria', {
    nivel: 'empresa',
    valor: 100,
  });
  expect(tarifa.estado).toBe(204);
  const tipo = await propietarioDe(s.e).post('/api/cultivos/tipos-de-labor', {
    ...{ nombre: 'Chapeo', rubroId, aplicaInsumos: false, esCosecha: false, esTransformacion: false, activo: true },
  });
  expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
  return tipo.cuerpo.id as string;
}

/** Una labor de 8 jornales (Q800.00). */
export const registrarLabor = (
  s: EscenarioDeCostos,
  labor: { cicloId: string; tipoDeLaborId: string; fecha?: string },
) => propietarioDe(s.e).post('/api/cultivos/labores', { fecha: INICIO_CON_COSTOS, jornales: '8', ...labor });

export const anular = async (s: EscenarioDeCostos, ruta: string) => {
  const respuesta = await propietarioDe(s.e).post(`${ruta}/anular`, { motivo: 'Fue en otra fecha' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

/** Lo que la apertura contable lleva a la fecha del cultivo del ciclo, en centavos. */
export async function saldoDeAperturaAl(
  s: EscenarioDeCostos,
  cicloId: string,
  fecha: string,
): Promise<number | undefined> {
  const respuesta = await preguntarACultivos(s.e.siembras, (operador) =>
    mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'apertura' }),
  );
  const cultivo = (await propietarioDe(s.e).get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.cultivoId as string;
  return respuesta?.lineas.find((l) => l.llave === cultivo)?.montoCentavos;
}
