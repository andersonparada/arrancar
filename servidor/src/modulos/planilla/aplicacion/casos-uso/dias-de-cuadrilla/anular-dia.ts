import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RespuestaDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { RECURSO_DE_DIAS } from './corregir-dia.js';
import type { DependenciasDeCorreccion } from './dependencias-de-dias.js';
import * as cambiar from './dia-por-cambiar.js';
import { enviarACultivos } from './labores-en-siembras.js';
import { proyectarDia } from './ver-el-dia.js';

export class AnularDiaDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCorreccion) {}

  /**
   * Anula el día con sus novedades y deja en la auditoría cómo estaba. No se anula si alguien ya está en una planilla o si
   * tiene personas que el usuario no ve. La finca y la fecha quedan libres para anotarlo de nuevo.
   * @throws DiaNoSePuedeGuardar, RecursoNoEncontrado
   */
  ejecutar(operador: Operador, { diaId, motivo }: { diaId: string; motivo: string }): Promise<RespuestaDeDia> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const leido = await cambiar.diaParaCambiar(this.dependencias, diaId);
      const { pagos } = await cambiar.tomarAlDia(this.dependencias, leido);
      const enPlanilla = cambiar.enPlanillaPorPersona(leido, pagos);
      cambiar.exigirSinPlanilla(leido, { tomadas: [...enPlanilla.keys()], enPlanilla });
      const antes = proyectarDia(leido, enPlanilla);
      await this.retirarTodo(leido, pagos);
      const { avisos } = await this.retirarDeCultivos(operador, leido, motivo);
      await this.dependencias.correccion.anular(leido.dia, { usuarioId: operador.usuarioId, motivo });
      const registro = { recurso: RECURSO_DE_DIAS, registroId: diaId, accion: 'anular' as const };
      await this.dependencias.auditoria.registrar({ ...registro, motivo, anterior: antes });
      return { diaId, version: leido.dia.version + 1, avisos, labores: [] };
    });
  }

  private retirarDeCultivos(operador: Operador, { dia, detalle }: cambiar.DiaLeido, motivo: string) {
    const { id: diaId, fecha, localidadId } = dia;
    const retirar = detalle.tarjetas
      .filter(({ lugar }) => lugar)
      .map(({ id }) => ({ laborDelDiaId: id, motivo, reemplazadaPor: null }));
    const orden = { diaId, fecha, localidadId, tarjetas: [], cambiarGente: [], retirar };
    return enviarACultivos(this.dependencias, operador, orden);
  }

  private async retirarTodo(
    { detalle }: cambiar.DiaLeido,
    pagos: Awaited<ReturnType<typeof cambiar.tomarAlDia>>['pagos'],
  ): Promise<void> {
    const asistencias = detalle.asistencias.map(({ id }) => id);
    const tarjetas = detalle.tarjetas.map(({ id }) => id);
    await this.dependencias.correccion.retirar({ asistencias, tarjetas });
    await cambiar.anularSusNovedades(this.dependencias, pagos, new Set(asistencias));
  }
}
