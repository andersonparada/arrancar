import type { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import type { VistaDeCuadrilla } from '../../dto/cuadrilla.dto.js';
import type {
  JornadaDeCuadrillaDto,
  RespuestaDeJornada,
  SolicitudDeCorreccion,
} from '../../dto/jornada-de-cuadrilla.dto.js';
import { proyectarMontosDeJornada } from '../../proyector-de-cuadrillas.js';
import {
  jornadaParaAuditar,
  jornadaParaCambiar,
  RECURSO_DE_JORNADAS,
  type DependenciasDeJornadas,
  type Operador,
} from './dependencias-de-jornadas.js';
import { avisosAlAnotar, prepararJornada } from './preparar-jornada.js';
import { retirarReparto } from './retirar-reparto.js';

/** Retira su reparto, la marca anulada y deja la jornada como estaba en la auditoría. */
async function anular(
  dependencias: DependenciasDeJornadas,
  operador: Operador,
  { jornada, motivo, corregidaCon }: { jornada: JornadaDeCuadrilla; motivo: string; corregidaCon?: string },
): Promise<void> {
  const { jornadas, auditoria } = dependencias;
  jornada.exigirVigente();
  const antes = await jornadaParaAuditar(dependencias, jornada.id.valor);
  await retirarReparto(dependencias, jornada);
  jornada.anular({ usuarioId: operador.usuarioId, en: new Date(), motivo });
  await jornadas.guardar(jornada);
  await auditoria.registrar({
    recurso: RECURSO_DE_JORNADAS,
    registroId: jornada.id.valor,
    accion: 'anular',
    motivo,
    anterior: corregidaCon === undefined ? antes : { ...antes, corregidaCon },
  });
}

export class AnularJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /**
   * Anula la jornada y, si estaba repartida, sus novedades.
   * @throws RecursoNoEncontrado, JornadaAnulada, JornadaEnPlanillaCalculada, JornadaEnPlanillaCerrada,
   *   RepartoFueraDeAlcance o JornadaInvalida (motivo).
   */
  ejecutar(
    operador: Operador,
    { jornadaId, motivo, vista }: { jornadaId: string; motivo: string; vista: VistaDeCuadrilla },
  ): Promise<JornadaDeCuadrillaDto> {
    const { unidadDeTrabajo, jornadas, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornada = await jornadaParaCambiar(jornadas, jornadaId);
      await anular(this.dependencias, operador, { jornada, motivo });
      return proyectarMontosDeJornada(await consultas.obtener(jornadaId), vista);
    });
  }
}

interface PeticionDeCorreccion {
  jornadaId: string;
  solicitud: SolicitudDeCorreccion;
  vista: VistaDeCuadrilla;
}

export class CorregirJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /**
   * Una jornada no se edita: se anula y se registra otra, en la misma transacción. La nueva nace sin repartir y hereda
   * lo pactado de la anterior.
   * @throws Lo de anular y lo de registrar.
   */
  ejecutar(operador: Operador, peticion: PeticionDeCorreccion): Promise<RespuestaDeJornada> {
    const { unidadDeTrabajo, jornadas, cuadrillas, consultas } = this.dependencias;
    const { jornadaId, solicitud, vista } = peticion;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await jornadaParaCambiar(jornadas, jornadaId);
      anterior.exigirVigente();
      const cuadrilla = await cuadrillaExistente(cuadrillas, anterior.instantanea().cuadrillaId);
      const nueva = await prepararJornada(this.dependencias, operador, { cuadrilla, datos: solicitud });
      nueva.heredarTarifasDe(anterior.instantanea());
      await anular(this.dependencias, operador, {
        jornada: anterior,
        motivo: solicitud.motivo,
        corregidaCon: nueva.id.valor,
      });
      await jornadas.agregar(nueva);
      const avisos = await avisosAlAnotar(this.dependencias, operador, nueva);
      return { jornada: proyectarMontosDeJornada(await consultas.obtener(nueva.id.valor), vista), avisos };
    });
  }
}
