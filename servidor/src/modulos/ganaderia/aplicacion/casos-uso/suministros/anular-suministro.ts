import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeAnulacionDeSuministro, SuministroDto } from '../../dto/suministro.dto.js';
import { suministroExistente, type DependenciasDeSuministros } from './dependencias-de-suministros.js';

interface Anulacion {
  suministroId: string;
  solicitud: SolicitudDeAnulacionDeSuministro;
}

export class AnularSuministro {
  constructor(private readonly dependencias: DependenciasDeSuministros) {}

  /**
   * Anula un suministro y, con él, su salida de bodega (la orden de origen: el alimento vuelve al inventario); queda
   * en la auditoría con cómo estaba y el motivo.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve.
   */
  ejecutar(operador: Operador, { suministroId, solicitud }: Anulacion): Promise<SuministroDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, inventario } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const suministro = await suministroExistente(repositorio, suministroId);
      const anterior = await consultas.obtener(suministroId);
      suministro.anular({ por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo });
      await repositorio.guardarAnulacion(suministro);
      const motivo = suministro.instantanea().motivoDeAnulacion ?? solicitud.motivo;
      await inventario.anularDescarga(operador, { origenId: suministroId, motivo });
      await auditoria.registrar({
        recurso: 'ganaderia.suministros',
        registroId: suministroId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return consultas.obtener(suministroId);
    });
  }
}
