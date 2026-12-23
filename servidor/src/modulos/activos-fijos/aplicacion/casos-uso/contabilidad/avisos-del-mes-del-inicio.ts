import type { ConsultasParaContabilidad } from '../../puertos/consultas-para-contabilidad.js';
import { primerDiaDelMes, sumarDias } from './corte-contable.js';
import { avisoDeBajasDelMesDelInicio, avisoDeInicioAMitadDeMes } from './saldos-de-apertura.js';

/**
 * Los avisos de un inicio que no es día 1 (no bloquean): el mes del inicio se deprecia completo en su partida de fin de
 * mes y los activos dados de baja en ese mes antes del inicio no están en la apertura aunque tengan cuota.
 * `fecha` es el día anterior al inicio.
 */
export async function avisosDelMesDelInicio(consultas: ConsultasParaContabilidad, fecha: string): Promise<string[]> {
  const inicio = sumarDias(fecha, 1);
  const mes = primerDiaDelMes(inicio);
  if (inicio === mes) return [];
  const avisos: string[] = [];
  if (await consultas.hayDepreciacionDelMes(mes)) avisos.push(avisoDeInicioAMitadDeMes(mes));
  const bajas = await consultas.bajasConDepreciacion({ desde: mes, hasta: fecha });
  if (bajas.cantidad > 0) avisos.push(avisoDeBajasDelMesDelInicio(bajas));
  return avisos;
}
