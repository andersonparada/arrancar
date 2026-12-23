import type { AvisoDeJornada } from '../../dto/jornada-de-cuadrilla.dto.js';
import { avisosDelReparto } from './avisos-del-reparto.js';
import { jornadaParaAuditar, RECURSO_DE_JORNADAS, type Operador } from './dependencias-de-jornadas.js';
import type { DependenciasDelReparto } from './dependencias-del-reparto.js';
import { armarPlan, type ContextoDelPlan } from './plan-del-reparto.js';
import type { RepartoPreparado } from './repartir-jornada.js';
import { retirarReparto } from './retirar-reparto.js';

/** Lo elegido en el reparto vigente para quien tenía unidades: sin una elección nueva, se conserva. */
async function elegidasDe(
  { reparto }: DependenciasDelReparto,
  jornadaId: string,
): Promise<ContextoDelPlan['elegidas']> {
  const vigentes = await reparto.asistentesVigentes(jornadaId);
  return new Map(
    vigentes.flatMap((a) => (a.unidades !== null && a.sePagaPor !== 'sueldo' ? [[a.trabajadorId, a.sePagaPor]] : [])),
  );
}

async function contextoDelPlan(
  dependencias: DependenciasDelReparto,
  operador: Operador,
  { jornada, personas, condiciones }: RepartoPreparado,
): Promise<ContextoDelPlan> {
  const { delReparto, politicas } = dependencias;
  const { fecha, conceptoDeUnidadesId } = jornada.instantanea();
  const ids = personas.map(({ trabajadorId }) => trabajadorId);
  return {
    jornada,
    condiciones,
    registrado: await delReparto.registradoDeVarios(ids, fecha, jornada.id.valor),
    elegidas: await elegidasDe(dependencias, jornada.id.valor),
    mixtoPorOmision: await politicas.mixtoConTareas(operador),
    valorDelConcepto: conceptoDeUnidadesId === null ? null : await delReparto.valorDelConcepto(conceptoDeUnidadesId),
    conceptoJornal: await delReparto.conceptoJornal(),
  };
}

/** `confirmar` la primera vez, con lo que queda; `corregir` al volver a repartir, con el antes y el después. */
async function auditar(
  dependencias: DependenciasDelReparto,
  jornadaId: string,
  antes: Awaited<ReturnType<typeof jornadaParaAuditar>>,
): Promise<void> {
  const despues = await jornadaParaAuditar(dependencias, jornadaId);
  const primera = antes.repartidaEn === null;
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_JORNADAS,
    registroId: jornadaId,
    accion: primera ? 'confirmar' : 'corregir',
    anterior: primera ? despues : { antes, despues },
  });
}

/**
 * El paso 7: retira el reparto anterior, escribe el nuevo y marca la jornada. La base revisa al confirmar que todo
 * cuadre. Devuelve los avisos de las personas.
 */
export async function escribirReparto(
  dependencias: DependenciasDelReparto,
  operador: Operador,
  preparado: RepartoPreparado,
): Promise<AvisoDeJornada[]> {
  const { jornada, personas, condiciones } = preparado;
  const { delReparto, reparto, jornadas } = dependencias;
  const jornadaId = jornada.id.valor;
  const contexto = await contextoDelPlan(dependencias, operador, preparado);
  const nombres = await delReparto.nombres(personas.map(({ trabajadorId }) => trabajadorId));
  const plan = armarPlan(personas, contexto, nombres);
  const antes = await jornadaParaAuditar(dependencias, jornadaId);
  await retirarReparto(dependencias, jornada);
  await reparto.agregar(plan.asistentes);
  await reparto.agregarNovedades(plan.novedades);
  jornada.marcarRepartida(operador.usuarioId, new Date());
  await jornadas.guardar(jornada);
  await auditar(dependencias, jornadaId, antes);
  const { grupoDePagoId, conceptoDeUnidadesId } = jornada.instantanea();
  const { registrado } = contexto;
  const datos = { personas, condiciones, registrado, nombres, conceptoDeUnidadesId };
  return avisosDelReparto({ ...datos, grupoDePagoId: grupoDePagoId! });
}
