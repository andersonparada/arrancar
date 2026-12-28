import { esCero } from '../fraccion.js';
import { numeroDeTexto } from '../dinero.js';
import type { AvisoDeRecibo } from '../salida.js';
import { aniosAnteriores, hayAniosSinHistorial } from './anios-de-servicio.js';
import { ultimoAniversario } from './fechas.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito } from './tipos.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

/**
 * Lo que el recibo avisa de las vacaciones de los años completos anteriores (sin cifras): que no se pudieron calcular por
 * falta de historial, que hay años más viejos que los 5 reclamables y que unas vacaciones gozadas no traen sus días.
 */
export function avisosDeAniosAnteriores(entrada: EntradaDeFiniquito): AvisoDeRecibo[] {
  const anteriores = aniosAnteriores(entrada, ultimoAniversario(entrada.antiguedadDesde, entrada.fechaDeFin));
  const avisos: AvisoDeRecibo[] = [];
  if (hayAniosSinHistorial(entrada, anteriores)) avisos.push(aviso('vacaciones_de_anios_anteriores_por_revisar'));
  if (anteriores.haySinReclamar) avisos.push(aviso('vacaciones_pendientes_mayores_a_5_anios'));
  if (entrada.goces.some(({ dias }) => esCero(numeroDeTexto(dias)))) avisos.push(aviso('vacaciones_gozadas_sin_dias'));
  return avisos;
}

/** Lo gozado por adelantado según el saldo inicial no cabe en el derecho: el exceso no se cobra, pero se dice. */
export const avisosDelAdelanto = (computos: readonly ComputoDeFiniquito[]): AvisoDeRecibo[] =>
  computos.some(({ parametros }) => parametros['adelantoSobreElDerecho'] === true)
    ? [aviso('vacaciones_adelantadas_sobre_el_derecho')]
    : [];

/** El diario de unas vacaciones no llegaba al salario mínimo y se pagó el mínimo: la boleta lo dice. */
export const avisosDelMinimo = (computos: readonly ComputoDeFiniquito[]): AvisoDeRecibo[] =>
  computos.some(({ parametros }) => parametros['subidoAlMinimo'] === true) ? [aviso('diario_subido_al_minimo')] : [];
