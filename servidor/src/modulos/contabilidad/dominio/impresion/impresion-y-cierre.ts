import { MES_DE_CIERRE, type ClaveDePeriodo, type EstadoDePeriodo } from '../periodo.js';
import {
  ConfirmeElDiarioAntesDelCierre,
  EjercicioAnteriorSinCerrarParaImprimir,
  EstadosDelAnioHastaElCierre,
} from './errores-de-impresion.js';
import type { SolicitudDeLibro } from './libros.js';
import { mesDeInicioDe } from './solicitud-de-libro.js';

/**
 * Los Estados Financieros que llegan a diciembre se piden hasta el 13 (con el cierre), y el 13 no se pide solo.
 * @throws EstadosDelAnioHastaElCierre
 */
export function exigirEstadosHastaElCierre({ libro, desdeMes, hastaMes }: SolicitudDeLibro): void {
  if (libro !== 'estados_financieros') return;
  if (hastaMes === 12 || desdeMes === MES_DE_CIERRE) throw new EstadosDelAnioHastaElCierre();
}

/**
 * El Mayor y los Estados Financieros arrastran saldos y piden cerrado el año anterior; el Diario solo pide que se
 * confirme. El primer año de la contabilidad no tiene anterior.
 * @throws EjercicioAnteriorSinCerrarParaImprimir, ConfirmeElDiarioAntesDelCierre
 */
export function exigirElAnioAnteriorCerrado(datos: {
  solicitud: SolicitudDeLibro;
  fechaDeInicio: string;
  periodos: ReadonlyArray<ClaveDePeriodo & { estado: EstadoDePeriodo }>;
  confirmaDiarioAntesDelCierre?: boolean;
}): void {
  const { solicitud, fechaDeInicio, periodos } = datos;
  const anterior = solicitud.ejercicio - 1;
  if (anterior < mesDeInicioDe(fechaDeInicio).ejercicio) return;
  const el13 = periodos.find((p) => p.ejercicio === anterior && p.mes === MES_DE_CIERRE);
  if (el13 && el13.estado !== 'abierto') return;
  if (solicitud.libro === 'mayor' || solicitud.libro === 'estados_financieros')
    throw new EjercicioAnteriorSinCerrarParaImprimir(anterior);
  if (solicitud.libro === 'diario' && !datos.confirmaDiarioAntesDelCierre)
    throw new ConfirmeElDiarioAntesDelCierre(anterior);
}
