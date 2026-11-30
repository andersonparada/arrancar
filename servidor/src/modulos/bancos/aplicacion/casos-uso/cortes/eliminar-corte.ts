import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CorteConConciliacion } from '../../../dominio/errores-de-cortes.js';
import { corteBloqueado, type DependenciasDeCortes } from './dependencias-de-cortes.js';

interface EliminacionDeCorte {
  corteId: string;
  motivo: string;
}

/** Elimina un corte que aún no se concilió; queda en la auditoría tal como estaba, con el motivo. */
export class EliminarCorte {
  constructor(private readonly dependencias: DependenciasDeCortes) {}

  /** @throws CorteConConciliacion si ya tiene una conciliación (elimínela primero). */
  ejecutar(operador: Operador, { corteId, motivo }: EliminacionDeCorte): Promise<void> {
    const { unidadDeTrabajo, cortes, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await corteBloqueado(cortes, corteId);
      if (await cortes.conciliacionDe(corteId)) throw new CorteConConciliacion();
      const anterior = await cortes.obtener(corteId);
      await cortes.eliminar(corteId);
      await auditoria.registrar({
        recurso: 'bancos.cortes-de-tarjeta',
        registroId: corteId,
        accion: 'eliminar',
        anterior,
        motivo,
      });
    });
  }
}
