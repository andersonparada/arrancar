import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeCultivo } from '../../datos-de-cultivo.js';
import type { CultivoDto, SolicitudDeCultivo } from '../../dto/cultivo.dto.js';
import { cultivoExistente, type DependenciasDeCultivos } from './dependencias-de-cultivos.js';

interface CambioDeCultivo {
  cultivoId: string;
  solicitud: SolicitudDeCultivo;
}

export class ActualizarCultivo {
  constructor(private readonly dependencias: DependenciasDeCultivos) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { cultivoId, solicitud }: CambioDeCultivo): Promise<CultivoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cultivo = await cultivoExistente(repositorio, cultivoId);
      const anterior = await consultas.obtener(cultivoId);
      cultivo.cambiarDatos(datosDeCultivo(solicitud));
      await repositorio.guardar(cultivo);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'cultivos.cultivos',
        registroId: cultivoId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(cultivoId);
    });
  }
}
