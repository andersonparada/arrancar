import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  complementosDelDia,
  hayTiempoPerdido,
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
  { fecha }: Fecha,
  datos: { clave: Clave; complemento: ComplementoDelDia; antes: { monto: number; perdido: number } },
  contexto: ContextoDeCalculo,
): LineaCalculada[] {
  const { clave, complemento, antes } = datos;
  const monto = complemento.debido - antes.monto;
  if (monto <= 0) return [];
  const perdido = Math.min(monto, Math.max(0, complemento.perdido - antes.perdido));
  const linea = { monto, origen: 'sistema', fecha, tiempoPerdido: perdido === 0 ? null : perdido } as const;
  return [lineaDe(contexto.conceptoDeSistema(clave), linea)];
}

function lineasDeLaFecha(fecha: Fecha, del: ComplementosDelDia, contexto: ContextoDeCalculo): LineaCalculada[] {
  const { pagado } = fecha;
  const minimo = { monto: pagado.minimo, perdido: pagado.perdidoMinimo };
  const jornal = { monto: pagado.jornal, perdido: pagado.perdidoJornal };
  return [
    ...lineaDelComplemento(
      fecha,
      { clave: 'complemento_salario_minimo', complemento: del.minimo, antes: minimo },
      contexto,
    ),
    ...lineaDelComplemento(fecha, { clave: 'complemento_al_jornal', complemento: del.jornal, antes: jornal }, contexto),
  ];
}

/** Lo que se avisa de una fecha que esta planilla paga: que ya se había pagado de más, o que falta el mínimo. */
function avisosDeLaFecha(
  { fecha, dia, pagado }: Fecha,
  del: ComplementosDelDia,
  contexto: ContextoDeCalculo,
): AvisoDeRecibo[] {
  const { configuracion, localidadSinDepartamento } = contexto.entrada;
  const avisos: AvisoDeRecibo[] = [];
  const antes = pagado.minimo + pagado.jornal;
  if (antes > del.minimo.debido + del.jornal.debido) {
    avisos.push({ codigo: 'complemento_ya_pagado', detalle: fecha, monto: deCentavos(antes) });
  }
  const haceFalta = configuracion.complementoAlMinimo !== 'apagado' || hayTiempoPerdido(dia);
  if (dia.minimo === null && haceFalta && !localidadSinDepartamento) {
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
    const efectivo = soloLoPagado ? pagado.minimo + pagado.jornal : del.minimo.efectivo + del.jornal.efectivo;
    total.porFecha.set(fecha, efectivo);
    if (!sePaga) continue;
    total.lineas.push(...lineasDeLaFecha({ fecha, dia, pagado }, del, contexto));
    total.sinPagar.push(...sinPagarDe(fecha, del));
    total.avisos.push(...avisosDeLaFecha({ fecha, dia, pagado }, del, contexto));
  }
  return total;
}
