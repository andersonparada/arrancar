import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ActivoConMovimientos, ActivoInvalido } from '../../../dominio/errores-de-activo.js';
import { ActivoConLibrosUsados } from '../../../dominio/errores-de-depreciacion.js';
import { exigirMesAbierto } from '../traslados/dependencias-de-traslados.js';
import type { DependenciasDeAnularDeOrigen } from './dependencias-de-origen.js';

/** Lo que manda el módulo de origen (la orden `activos-fijos.anular_activo_de_origen`). */
export interface AnulacionDeOrigenPedida {
  modulo: string;
  origenId: string;
  motivo: string;
}

export class AnularActivoDeOrigen {
  constructor(private readonly dependencias: DependenciasDeAnularDeOrigen) {}

  /**
   * Deshace el alta que hizo un módulo de origen: borra el activo con su costo y sus tramos y deja en la auditoría
   * (`anular`, con el motivo) la ficha como estaba. El activo se busca por el módulo y el id de origen **juntos**.
   * @throws RecursoNoEncontrado si no hay activo de ese módulo y origen (o no se ve): no dice más.
   * @throws ActivoInvalido si falta el motivo.
   * @throws ActivoConLibrosUsados si un cierre de depreciación ya usó sus tramos; MesCerrado si el mes del uso cerró.
   * @throws ActivoConMovimientos si ya tiene traslados, mejoras, bajas, divisiones o componentes.
   */
  ejecutar(operador: Operador, pedido: AnulacionDeOrigenPedida): Promise<{ activoId: string }> {
    const { unidadDeTrabajo, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const motivo = pedido.motivo.trim();
      if (!motivo) throw new ActivoInvalido('Escriba el motivo de la anulación.');
      const activo = await this.cargarAnulable(pedido);
      const registroId = activo.id.valor;
      const anterior = await this.comoEstaba(registroId);
      await this.dependencias.repositorio.eliminar(activo);
      await auditoria.registrar({ recurso: 'activos-fijos.activos', registroId, accion: 'anular', anterior, motivo });
      return { activoId: registroId };
    });
  }

  /** El activo de ese módulo y origen, bloqueado, si se puede deshacer su alta. */
  private async cargarAnulable({ modulo, origenId }: AnulacionDeOrigenPedida) {
    const { origen, cierres, repositorio } = this.dependencias;
    await cierres.bloquear('compartido');
    const activo = await origen.activoDeOrigenBloqueando({ modulo, origenId });
    if (!activo) throw new RecursoNoEncontrado('El activo de origen');
    const { id, fechaDeInicioDeUso } = activo.instantanea();
    if (await cierres.usaronTramosDelActivo(id.valor)) throw new ActivoConLibrosUsados();
    if (fechaDeInicioDeUso) await exigirMesAbierto(cierres, fechaDeInicioDeUso);
    if ((await repositorio.tieneComponentes(id)) || (await repositorio.tieneMovimientos(id)))
      throw new ActivoConMovimientos();
    return activo;
  }

  /** La ficha con sus costos, para la auditoría. */
  private async comoEstaba(activoId: string) {
    const { consultas, consultasDeCostos } = this.dependencias;
    return { ...(await consultas.obtener(activoId)), costos: (await consultasDeCostos.deActivo(activoId)).costos };
  }
}
