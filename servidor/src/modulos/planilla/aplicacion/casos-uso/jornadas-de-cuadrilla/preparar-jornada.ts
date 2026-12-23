import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import type { DatosEscritosDeJornada } from '../../../dominio/cuadrillas/datos-de-jornada.js';
import {
  JornadaEnFechaFutura,
  JornadaEnOtraLocalidad,
  JornadaInvalida,
} from '../../../dominio/cuadrillas/errores-de-jornada.js';
import { AVISO_DE_JORNADA_ANTIGUA, esJornadaAntigua } from '../../../dominio/cuadrillas/jornada-antigua.js';
import { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import type { AvisoDeJornada } from '../../dto/jornada-de-cuadrilla.dto.js';
import type { PlanillaDeLaFecha } from '../../puertos/puertos-de-cuadrillas.js';
import type { DependenciasDeJornadas, Operador } from './dependencias-de-jornadas.js';

/** La localidad pedida existe, está activa y, si no es la de la cuadrilla, la empresa lo permite. */
export async function revisarLocalidad(
  { politicas, ubicacion }: Pick<DependenciasDeJornadas, 'politicas' | 'ubicacion'>,
  operador: Operador,
  { base, pedida }: { base: string; pedida: string },
): Promise<void> {
  if (pedida !== base && !(await politicas.jornadasEnOtraLocalidad(operador))) throw new JornadaEnOtraLocalidad();
  const localidad = await ubicacion.localidad(pedida);
  if (!localidad) throw new RecursoNoEncontrado('La localidad');
  if (!localidad.activa) throw new JornadaInvalida('La localidad está inactiva.', 'localidadId');
}

/** La jornada nueva, revisada contra su cuadrilla, la fecha de hoy y la localidad. */
export async function prepararJornada(
  dependencias: DependenciasDeJornadas,
  operador: Operador,
  { cuadrilla, datos }: { cuadrilla: Cuadrilla; datos: DatosEscritosDeJornada },
): Promise<JornadaDeCuadrilla> {
  cuadrilla.exigirQueAdmitaLaFecha(datos.fecha);
  if (datos.fecha > (await dependencias.reloj.hoy(operador))) throw new JornadaEnFechaFutura();
  const propiedades = cuadrilla.instantanea();
  const jornada = JornadaDeCuadrilla.anotar(propiedades, datos);
  await revisarLocalidad(dependencias, operador, { base: propiedades.localidadId, pedida: datos.localidadId });
  return jornada;
}

/** Lo que dice la planilla de la fecha: si ya está calculada o aprobada. */
export function avisosDePlanilla(planillas: PlanillaDeLaFecha[]): AvisoDeJornada[] {
  const estados = new Set(planillas.map(({ estado }) => estado));
  const calculada = estados.has('calculada')
    ? [
        {
          codigo: 'fecha_de_planilla_calculada',
          mensaje: 'La planilla de esa fecha ya está calculada: hay que volver a calcularla.',
        },
      ]
    : [];
  const aprobada =
    estados.has('aprobada') || estados.has('pagada')
      ? [
          {
            codigo: 'fecha_de_planilla_aprobada',
            mensaje: 'La planilla de esa fecha ya está aprobada: esas personas cobrarán en una complementaria.',
          },
        ]
      : [];
  return [...calculada, ...aprobada];
}

/** Una jornada vieja solo avisa (S-7). */
export async function avisosDeAtraso(
  { reloj, politicas }: DependenciasDeJornadas,
  operador: Operador,
  fecha: string,
): Promise<AvisoDeJornada[]> {
  const dias = await politicas.diasParaAvisarJornadaAntigua(operador);
  return esJornadaAntigua(fecha, await reloj.hoy(operador), dias) ? [AVISO_DE_JORNADA_ANTIGUA] : [];
}

/** Los avisos al anotar: el estado de su planilla y otra jornada de la cuadrilla el mismo día. */
export async function avisosAlAnotar(
  dependencias: DependenciasDeJornadas,
  operador: Operador,
  jornada: JornadaDeCuadrilla,
): Promise<AvisoDeJornada[]> {
  const { consultas } = dependencias;
  const { grupoDePagoId, fecha, cuadrillaId } = jornada.instantanea();
  const planillas = await consultas.planillasDeLaFecha(grupoDePagoId === null ? [] : [grupoDePagoId], fecha);
  const otra = await consultas.hayOtraEnLaFecha(cuadrillaId, fecha, jornada.id.valor);
  const repetida = otra
    ? [
        {
          codigo: 'jornada_repetida',
          mensaje: 'Ya hay otra jornada de esta cuadrilla ese día: revise que no sea la misma.',
        },
      ]
    : [];
  return [...avisosDePlanilla(planillas), ...repetida, ...(await avisosDeAtraso(dependencias, operador, fecha))];
}
