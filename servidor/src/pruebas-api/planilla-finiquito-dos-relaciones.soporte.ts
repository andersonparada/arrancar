import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';

/** Dos semanas de marzo de 2026: la relación de la primera termina el 6 y la segunda empieza el 9. */
export const FIN_UNO = '2026-03-06';
export const FIN_DOS = '2026-03-13';
export const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

export async function prepararCifra(entorno: ReturnType<typeof usarEntornoApi>, fuente: string): Promise<void> {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${fuente}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
}

export async function terminar(contabilidad: ContabilidadDePlanilla, fechaDeFin: string): Promise<void> {
  const { cuenta, escenario } = contabilidad;
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
}

/** Calcula y aprueba la ordinaria de la semana `n` con cinco días de jornal. Devuelve su id. */
export async function ordinaria(contabilidad: ContabilidadDePlanilla, n: number): Promise<string> {
  const { cuenta, escenario, aprobador } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const novedades = [0, 1, 2, 3, 4].map((dia) =>
    novedadDeDias(escenario, new Date(Date.UTC(2026, 2, 2 + 7 * n + dia)).toISOString().slice(0, 10)),
  );
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planilla.id;
}

/** La persona vuelve a entrar: sin más, el lunes 9 de marzo y sin conservar antigüedad. */
export async function reingresar(
  { cuenta, escenario }: ContabilidadDePlanilla,
  fechas: { desde?: string; antiguedadDesde?: string } = {},
): Promise<void> {
  const { desde = '2026-03-09', antiguedadDesde = desde } = fechas;
  const alta = altaDeTrabajador(escenario);
  const respuesta = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/relaciones`, {
    relacion: {
      ...alta.relacion,
      fechaDeInicio: desde,
      fechaDeFinEstimada: '2026-12-15',
      antiguedadDesde,
      motivoDeLaAntiguedad: 'Contrato de temporada nuevo, sin continuidad',
    },
    condicion: { ...alta.condicion, vigenteDesde: desde },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export async function preparar(
  entorno: ReturnType<typeof usarEntornoApi>,
  datos: { nombre: string; usuario: string; fuente: string },
): Promise<ContabilidadDePlanilla> {
  await prepararCifra(entorno, datos.fuente);
  const contabilidad = await prepararContabilidadDePlanilla(entorno, datos);
  await terminar(contabilidad, FIN_UNO);
  await ordinaria(contabilidad, 0);
  await reingresar(contabilidad);
  return contabilidad;
}

export interface LineaDeFiniquito {
  id: string;
  monto: string;
  pendienteNoDescontado: string;
  descuentoProgramadoId: string | null;
}

export interface ReciboDeRelacion {
  id: string;
  numero: number;
  periodoDesde: string;
  avisos: Array<{ codigo: string; detalle: string | null }>;
  lineas: LineaDeFiniquito[];
}

/** Los recibos del finiquito en orden de su fecha de fin. */
export async function recibosDelFiniquito(
  { cuenta }: ContabilidadDePlanilla,
  planillaId: string,
): Promise<ReciboDeRelacion[]> {
  const lista = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  return (lista as ReciboDeRelacion[]).sort((a, b) => a.periodoDesde.localeCompare(b.periodoDesde));
}

export async function finiquitoCalculado(
  contabilidad: ContabilidadDePlanilla,
  rango: { desde: string; hasta: string },
): Promise<string> {
  const { cuenta, escenario } = contabilidad;
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    ...rango,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  return creada.cuerpo.id as string;
}

/** Lo que cada recibo retuvo del descuento, en centavos. */
export const retenidoDe = (recibos: ReciboDeRelacion[], descuentoId: string): number[] =>
  recibos.map((recibo) =>
    Math.round(Number(recibo.lineas.find((l) => l.descuentoProgramadoId === descuentoId)?.monto ?? 0) * 100),
  );
