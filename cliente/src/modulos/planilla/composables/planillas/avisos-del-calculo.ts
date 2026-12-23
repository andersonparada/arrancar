import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ResultadoDelCalculo } from '../../servicios/planillas.api';

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** Lo que el cálculo dice además de «listo»: ajustes que se perdieron y personas que no tuvieron recibo. */
export function avisosDelCalculo(resultado: ResultadoDelCalculo): string[] {
  const avisos: string[] = [];
  const ajustes = resultado.ajustesDescartados;
  const esperan = resultado.sinRecibo.filter(({ codigo }) => codigo === 'finiquito_relacion_anterior_primero');
  const conMotivo = resultado.sinRecibo.flatMap(({ aviso }) => (aviso ? [aviso] : []));
  const sinRecibo = resultado.sinRecibo.filter(
    ({ aviso, codigo }) => !aviso && codigo !== 'finiquito_relacion_anterior_primero',
  ).length;
  if (ajustes > 0) {
    avisos.push(
      `Se descartaron ${plural(ajustes, 'ajuste hecho', 'ajustes hechos')} a mano: vuelva a hacerlos si hacen falta.`,
    );
  }
  if (sinRecibo > 0) {
    avisos.push(
      `${plural(sinRecibo, 'persona quedó', 'personas quedaron')} sin recibo por no tener nada que pagar en el período.`,
    );
  }
  avisos.push(...conMotivo);
  for (const fecha of new Set(esperan.map((persona) => persona.fecha ?? ''))) {
    avisos.push(`Liquide primero la relación que terminó el ${formatearFecha(fecha)}.`);
  }
  return avisos;
}
