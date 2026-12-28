import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AplicacionDto, SolicitudDeAnulacionDeAplicacion } from '../../dto/aplicacion-sanitaria.dto.js';
import { aplicacionExistente, type DependenciasDeSanidad } from './dependencias-de-sanidad.js';

interface Anulacion {
  aplicacionId: string;
  solicitud: SolicitudDeAnulacionDeAplicacion;
}

export class AnularAplicacion {
  constructor(private readonly dependencias: DependenciasDeSanidad) {}

  /**
   * Anula una aplicación que descargó inventario (y con ella su salida de bodega) o que dejó retiro de huevos; queda en la
   * auditoría con cómo estaba y el motivo. Una anulada deja de contar para el retiro.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws AplicacionSinDescarga si no descargó inventario ni dejó retiro de huevos (esa se elimina).
   * @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve.
   */
  ejecutar(operador: Operador, { aplicacionId, solicitud }: Anulacion): Promise<AplicacionDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, inventario } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const aplicacion = await aplicacionExistente(repositorio, aplicacionId);
      const anterior = await consultas.obtener(aplicacionId);
      aplicacion.anular({ por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo });
      await repositorio.guardarAnulacion(aplicacion);
      const { motivoDeAnulacion: motivo } = aplicacion.instantanea();
      if (aplicacion.descargoInventario)
        await inventario.anularDescarga(operador, { origenId: aplicacionId, motivo: motivo ?? solicitud.motivo });
      await auditoria.registrar({
        recurso: 'ganaderia.sanidad',
        registroId: aplicacionId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return consultas.obtener(aplicacionId);
    });
  }
}
