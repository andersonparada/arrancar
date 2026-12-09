import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeVariedad, VariedadDto } from '../../dto/variedad.dto.js';
import { variedadExistente, type DependenciasDeVariedades } from './dependencias-de-variedades.js';

interface CambioDeVariedad {
  cultivoId: string;
  variedadId: string;
  solicitud: SolicitudDeVariedad;
}

export class ActualizarVariedad {
  constructor(private readonly dependencias: DependenciasDeVariedades) {}

  /** @throws RecursoNoEncontrado si no existe, no es de la empresa o no es de ese cultivo. */
  ejecutar(operador: Operador, { cultivoId, variedadId, solicitud }: CambioDeVariedad): Promise<VariedadDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const variedad = await variedadExistente(repositorio, { cultivoId, variedadId });
      const anterior = await consultas.obtener(cultivoId, variedadId);
      variedad.cambiarDatos(solicitud);
      await repositorio.guardar(variedad);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'cultivos.variedades',
        registroId: variedadId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(cultivoId, variedadId);
    });
  }
}
