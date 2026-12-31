import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cerradaAlCerrar } from '../../../dominio/lo-recibido.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import {
  cancelarCorreos,
  exigirRevisionVista,
  ordenBloqueada,
  ordenLeida,
  RECURSO_DE_ORDENES,
  type DependenciasDeCorregir,
  type DependenciasDeEnvio,
} from './dependencias.js';

export interface PedidoConMotivo {
  ordenId: string;
  motivo: string;
  /** La revisión que vio quien cierra o anula. */
  revision: number;
}

export class CerrarOrden {
  constructor(private readonly dependencias: DependenciasDeEnvio & DependenciasDeCorregir) {}

  /** Lo pendiente de todas las líneas ya no se espera. @throws OrdenNoEditable u OrdenCambiada. */
  ejecutar(operador: Operador, { ordenId, motivo, revision }: PedidoConMotivo): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria, ahora } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const seguirIgual = await this.dependencias.loFacturado.tomar(operador, ordenId);
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      await seguirIgual();
      exigirRevisionVista(orden, revision);
      const anterior = await ordenLeida(this.dependencias, ordenId);
      orden.cerrar({ usuarioId: operador.usuarioId, en: ahora(), motivo });
      const lineas = anterior.lineas.map((l) => ({ lineaId: l.id, cantidadCerrada: cerradaAlCerrar(l) }));
      await repositorio.cerrarLineas({ ordenId, motivo: orden.instantanea().cierre!.motivo, lineas });
      await repositorio.guardar(orden);
      await cancelarCorreos(this.dependencias, operador, { ordenId, motivo: 'La orden se cerró.' });
      await auditoria.registrar({
        recurso: RECURSO_DE_ORDENES,
        registroId: ordenId,
        accion: 'cerrar',
        anterior,
        motivo,
      });
      return ordenLeida(this.dependencias, ordenId);
    });
  }
}
