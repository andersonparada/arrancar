import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  complementosDelDia,
  type ComplementoDelDia,
  type ComplementosDelDia,
  type DiaPorCompletar,
} from './complementos-de-la-fecha.js';
import type { ContextoDeCalculo } from './contexto.js';
import { diasPorCompletar } from './dia-por-completar.js';
import { lineaDe } from './lineas.js';
import { novedadesPagables } from './lineas-de-novedades.js';
import type { CLAVES_DE_COMPLEMENTOS } from './salario-por-jornada.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';
import { SIN_COMPLEMENTOS, type ComplementoPagado } from './ya-pagado.js';

type Clave = (typeof CLAVES_DE_COMPLEMENTOS)[number];

/** Lo que el complemento apagado dejó sin pagar en una fecha (centavos). */
export interface ComplementoSinPagar {
  fecha: string;
  clave: Clave;
  monto: number;
}

export interface Complementos {
  lineas: LineaCalculada[];
  /** Lo que la persona recibe de complementos por cada fecha, lo pague esta planilla u otra: base del séptimo y el asueto. */
  porFecha: Map<string, number>;
  sinPagar: ComplementoSinPagar[];
  avisos: AvisoDeRecibo[];
}

/** La fecha que se está completando y lo que otras planillas ya pagaron de ella. */
interface Fecha {
  fecha: string;
  dia: DiaPorCompletar;
  pagado: ComplementoPagado;
}

/** La línea de lo que falta por pagar de un complemento; sin diferencia, ninguna. */
function lineaDelComplemento(
  fecha: string,
  { clave, complemento }: { clave: Clave; complemento: ComplementoDelDia },
  contexto: ContextoDeCalculo,
): LineaCalculada[] {
  const { porPagar: monto, perdidoPorPagar } = complemento;
  if (monto <= 0) return [];
  const tiempoPerdido = perdidoPorPagar === 0 ? null : perdidoPorPagar;
  const linea = { monto, origen: 'sistema', fecha, tiempoPerdido } as const;
  return [lineaDe(contexto.conceptoDeSistema(clave), linea)];
}

const lineasDeLaFecha = (fecha: string, del: ComplementosDelDia, contexto: ContextoDeCalculo): LineaCalculada[] => [
  ...lineaDelComplemento(fecha, { clave: 'complemento_salario_minimo', complemento: del.minimo }, contexto),
  ...lineaDelComplemento(fecha, { clave: 'complemento_al_jornal', complemento: del.jornal }, contexto),
];

/** Lo que se avisa de una fecha que esta planilla paga: que ya se había pagado de más, o que falta el mínimo. */
function avisosDeLaFecha(
  { fecha, dia, pagado }: Fecha,
  del: ComplementosDelDia,
  contexto: ContextoDeCalculo,
): AvisoDeRecibo[] {
  const { localidadSinDepartamento } = contexto.entrada;
  const avisos: AvisoDeRecibo[] = [];
  const antes = pagado.minimo + pagado.jornal;
  if (antes > del.minimo.debido + del.jornal.debido) {
    avisos.push({ codigo: 'complemento_ya_pagado', detalle: fecha, monto: deCentavos(antes) });
  }
  // También con el complemento apagado: sin el mínimo no se sabe lo que quedó sin pagar.
  if (dia.minimo === null && !localidadSinDepartamento) {
    avisos.push({ codigo: 'sin_minimo_para_la_fecha', detalle: fecha });
  }
  return avisos;
}

const sinPagarDe = (fecha: string, del: ComplementosDelDia): ComplementoSinPagar[] =>
  (
    [
      { fecha, clave: 'complemento_salario_minimo', monto: del.minimo.sinPagar },
      { fecha, clave: 'complemento_al_jornal', monto: del.jornal.sinPagar },
    ] as const
  ).filter(({ monto }) => monto > 0);

const AVISO_SIN_PAGAR: Record<Clave, string> = {
  complemento_salario_minimo: 'complemento_no_pagado',
  complemento_al_jornal: 'jornal_no_completado',
};

/** Lo que quedó sin pagar se avisa por fecha, con la cifra aparte para que solo la vea quien ve montos. */
const avisoDeSinPagar = ({ fecha, clave, monto }: ComplementoSinPagar): AvisoDeRecibo => ({
  codigo: AVISO_SIN_PAGAR[clave],
  detalle: fecha,
  monto: deCentavos(monto),
});

/** Las fechas que esta planilla paga y las que solo cuentan para el séptimo y el asueto (previas y ya pagadas). */
function fechasDe(contexto: ContextoDeCalculo) {
  const { novedadesPrevias, yaPagado } = contexto.entrada;
  const pagables = novedadesPagables(contexto);
  const dias = diasPorCompletar([...novedadesPrevias, ...yaPagado.novedades, ...pagables], contexto);
  return {
    dias,
    queSePagan: new Set(pagables.map(({ fecha }) => fecha)),
    yaContadas: new Set(yaPagado.novedades.map(({ fecha }) => fecha)),
  };
}

/**
 * Los complementos al salario mínimo y al jornal pactado, por fecha (PL-DIA §4.4). Van antes del séptimo y del asueto, que
 * los incluyen. Solo esta planilla paga las fechas de sus novedades; de una fecha que ya pagó otra, la diferencia.
 */
export function calcularComplementos(contexto: ContextoDeCalculo): Complementos {
  const { configuracion, yaPagado } = contexto.entrada;
  const reglas = { complemento: configuracion.complementoAlMinimo, pisoDelJornal: configuracion.pisoDelJornal };
  const { dias, queSePagan, yaContadas } = fechasDe(contexto);
  const total: Complementos = { lineas: [], porFecha: new Map(), sinPagar: [], avisos: [] };
  for (const [fecha, dia] of dias) {
    const pagado = yaPagado.complementos.get(fecha) ?? SIN_COMPLEMENTOS;
    const del = complementosDelDia(dia, reglas, pagado);
    const sePaga = queSePagan.has(fecha);
    const soloLoPagado = !sePaga && yaContadas.has(fecha);
    const efectivo = soloLoPagado ? pagado.minimo + pagado.jornal : del.efectivo;
    total.porFecha.set(fecha, efectivo);
    if (!sePaga) continue;
    total.lineas.push(...lineasDeLaFecha(fecha, del, contexto));
    const sinPagar = sinPagarDe(fecha, del);
    total.sinPagar.push(...sinPagar);
    total.avisos.push(...sinPagar.map(avisoDeSinPagar), ...avisosDeLaFecha({ fecha, dia, pagado }, del, contexto));
  }
  return total;
}
