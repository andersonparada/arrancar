import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirMotivo, type DatosDeProteccion } from '../../../dominio/reglas-de-proteccion-de-maternidad.js';
import type { ProteccionDeMaternidadDto } from '../../dto/proteccion-de-maternidad.dto.js';
import {
  conFinDeLactanciaPropuesto,
  contextoDeLaProteccion,
  copiaDe,
  exigirQueSigaProtegiendoLasTerminaciones,
  proteccionADto,
  proteccionDeLaPersona,
  RECURSO_DE_PROTECCION,
  type DependenciasDeProteccion,
} from './dependencias-de-proteccion.js';

export class CorregirProteccion {
  constructor(private readonly dependencias: DependenciasDeProteccion) {}

  /**
   * Corrige las fechas de un registro. El motivo es obligatorio (no se escriben diagnósticos ni datos médicos) y la
   * auditoría permanente guarda el registro como estaba. Con parto real nuevo y sin fin de lactancia, lo propone.
   * @throws MotivoDeProteccionRequerido, ProteccionSinCambios, ProteccionDeMaternidadInvalida, RecursoNoEncontrado
   * @throws ProteccionUsadaEnUnaTerminacion si el cambio acorta lo que protegía la fecha de fin de una terminación hecha.
   */
  ejecutar(
    operador: Operador,
    entrada: { trabajadorId: string; proteccionId: string; datos: DatosDeProteccion; motivo: string },
  ): Promise<ProteccionDeMaternidadDto> {
    const motivo = exigirMotivo(entrada.motivo);
    const { unidadDeTrabajo, protecciones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const proteccion = await proteccionDeLaPersona(this.dependencias, entrada);
      const anterior = proteccionADto(proteccion);
      const contexto = await contextoDeLaProteccion(this.dependencias, operador, proteccion);
      const antes = copiaDe(proteccion);
      proteccion.corregir(await conFinDeLactanciaPropuesto(this.dependencias, operador, entrada.datos), contexto);
      await exigirQueSigaProtegiendoLasTerminaciones(this.dependencias, { antes, despues: proteccion });
      await protecciones.guardar(proteccion);
      await auditoria.registrar({
        recurso: RECURSO_DE_PROTECCION,
        registroId: anterior.id,
        accion: 'corregir',
        anterior,
        motivo,
      });
      return proteccionADto(proteccion);
    });
  }
}
