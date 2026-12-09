import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeDestino } from '../../datos-de-destino.js';
import type { DestinoDto, SolicitudDeDestino } from '../../dto/destino.dto.js';
import { destinoExistente, type DependenciasDeDestinos } from './dependencias-de-destinos.js';

interface CambioDeDestino {
  destinoId: string;
  solicitud: SolicitudDeDestino;
}

export class ActualizarDestino {
  constructor(private readonly dependencias: DependenciasDeDestinos) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { destinoId, solicitud }: CambioDeDestino): Promise<DestinoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const destino = await destinoExistente(repositorio, destinoId);
      const anterior = await consultas.obtener(destinoId);
      destino.cambiarDatos(datosDeDestino(solicitud));
      await repositorio.guardar(destino);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'cultivos.destinos',
        registroId: destinoId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(destinoId);
    });
  }
}
