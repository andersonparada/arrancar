import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import { datosDeRaza } from '../../datos-de-raza.js';
import type { RazaDto, SolicitudDeRaza } from '../../dto/raza.dto.js';
import { razaExistente, type DependenciasDeRazas } from './dependencias-de-razas.js';

interface CambioDeRaza {
  razaId: string;
  solicitud: SolicitudDeRaza;
}

export class ActualizarRaza {
  constructor(private readonly dependencias: DependenciasDeRazas) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws EspecieNoHabilitada si cambia a una especie que la empresa no maneja.
   */
  ejecutar(operador: Operador, { razaId, solicitud }: CambioDeRaza): Promise<RazaDto> {
    const { unidadDeTrabajo, repositorio, consultas, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const raza = await razaExistente(repositorio, razaId);
      const anterior = await consultas.obtener(razaId);
      if (solicitud.especie !== anterior.especie)
        exigirEspecieUsable(solicitud.especie, await configuracion.especiesHabilitadas(operador));
      raza.cambiarDatos(datosDeRaza(solicitud));
      await repositorio.guardar(raza);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'ganaderia.razas',
        registroId: razaId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(razaId);
    });
  }
}
