import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ResultadoDelCalculo } from '../../servicios/planillas.api';

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** Las razones de quedar sin recibo que ya tienen su propio texto. */
const CON_TEXTO_PROPIO = [
  'finiquito_relacion_anterior_primero',
  'falta_con_septimo_ya_pagado',
  'prestacion_ya_pagada',
  'sin_datos_para_calcular',
];

const conCodigo = ({ sinRecibo }: ResultadoDelCalculo, buscado: string) =>
  sinRecibo.filter(({ codigo }) => codigo === buscado);

/** Lo de quienes no entran en una planilla de Bono 14. */
function avisosDeLaPrestacion(resultado: ResultadoDelCalculo): string[] {
  const pagadas = conCodigo(resultado, 'prestacion_ya_pagada').length;
  const sinDatos = conCodigo(resultado, 'sin_datos_para_calcular').length;
  const avisos: string[] = [];
  if (pagadas > 0) {
    avisos.push(`${plural(pagadas, 'persona ya tiene pagado', 'personas ya tienen pagado')} este período.`);
  }
  if (sinDatos > 0) {
    avisos.push(
      `${plural(sinDatos, 'persona quedó', 'personas quedaron')} sin recibo porque no hay datos para calcular: revise Saldos iniciales.`,
    );
  }
  return avisos;
}

/** Lo que se dice de quienes quedaron sin recibo. */
function avisosDeSinRecibo(resultado: ResultadoDelCalculo): string[] {
  const avisos: string[] = [];
  const sinNada = resultado.sinRecibo.filter(
    ({ aviso, codigo }) => !aviso && !CON_TEXTO_PROPIO.includes(codigo),
  ).length;
  if (sinNada > 0) {
    avisos.push(
      `${plural(sinNada, 'persona quedó', 'personas quedaron')} sin recibo por no tener nada que pagar en el período.`,
    );
  }
  const tardias = conCodigo(resultado, 'falta_con_septimo_ya_pagado').length;
  if (tardias > 0) {
    avisos.push(
      `${plural(tardias, 'persona tiene', 'personas tienen')} una falta anotada después de pagado el séptimo: no se le quita lo pagado.`,
    );
  }
  avisos.push(...avisosDeLaPrestacion(resultado));
  avisos.push(...resultado.sinRecibo.flatMap(({ aviso }) => (aviso ? [aviso] : [])));
  const esperan = conCodigo(resultado, 'finiquito_relacion_anterior_primero');
  for (const fecha of new Set(esperan.map((persona) => persona.fecha ?? ''))) {
    avisos.push(`Liquide primero la relación que terminó el ${formatearFecha(fecha)}.`);
  }
  return avisos;
}

/** Lo que el cálculo dice además de «listo»: ajustes que se perdieron y personas que no tuvieron recibo. */
export function avisosDelCalculo(resultado: ResultadoDelCalculo): string[] {
  const ajustes = resultado.ajustesDescartados;
  const descartados =
    ajustes > 0
      ? [
          `Se descartaron ${plural(ajustes, 'ajuste hecho', 'ajustes hechos')} a mano: vuelva a hacerlos si hacen falta.`,
        ]
      : [];
  return [...descartados, ...avisosDeSinRecibo(resultado)];
}
