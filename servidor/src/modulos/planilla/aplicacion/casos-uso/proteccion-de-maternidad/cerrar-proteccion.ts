import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ProteccionDeMaternidadInvalida } from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import { esFechaIso } from '../../../dominio/fecha-iso.js';
import type { ProteccionDeMaternidadDto } from '../../dto/proteccion-de-maternidad.dto.js';
import {
  copiaDe,
  exigirQueSigaProtegiendoLasTerminaciones,
  proteccionADto,
  proteccionDeLaPersona,
  RECURSO_DE_PROTECCION,
  type DependenciasDeProteccion,
} from './dependencias-de-proteccion.js';

export class CerrarProteccion {
  constructor(private readonly dependencias: DependenciasDeProteccion) {}

  /**
   * Cierra la protección el día indicado (el embarazo terminó sin parto, por ejemplo): sin causa ni texto. La auditoría
   * permanente guarda el registro como estaba.
   * @throws ProteccionDeMaternidadInvalida, ProteccionSinCambios, RecursoNoEncontrado
   * @throws ProteccionUsadaEnUnaTerminacion si el cierre dejaría sin protección la fecha de fin de una terminación hecha.
   */
  ejecutar(
    operador: Operador,
    entrada: { trabajadorId: string; proteccionId: string; fecha: string },
  ): Promise<ProteccionDeMaternidadDto> {
    if (!esFechaIso(entrada.fecha))
      throw new ProteccionDeMaternidadInvalida('«Fecha de cierre» no es una fecha válida.');
    const { unidadDeTrabajo, protecciones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const proteccion = await proteccionDeLaPersona(this.dependencias, entrada);
      const anterior = proteccionADto(proteccion);
      const antes = copiaDe(proteccion);
      proteccion.cerrar(entrada.fecha);
      await exigirQueSigaProtegiendoLasTerminaciones(this.dependencias, { antes, despues: proteccion });
      await protecciones.guardar(proteccion);
      await auditoria.registrar({
        recurso: RECURSO_DE_PROTECCION,
        registroId: anterior.id,
        accion: 'cerrar',
        anterior,
      });
      return proteccionADto(proteccion);
    });
  }
}
