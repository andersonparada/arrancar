import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AutorizacionJudicial } from '../../../dominio/reglas-de-proteccion-de-maternidad.js';
import type { ProteccionDeMaternidadDto } from '../../dto/proteccion-de-maternidad.dto.js';
import {
  exigirAutorizacionSinUso,
  proteccionADto,
  proteccionDeLaPersona,
  RECURSO_DE_PROTECCION,
  type DependenciasDeProteccion,
} from './dependencias-de-proteccion.js';

export class AutorizarProteccion {
  constructor(private readonly dependencias: DependenciasDeProteccion) {}

  /**
   * Anota la autorización judicial para terminar la relación (CT art. 151 c): juzgado, expediente y fecha. Con ella la
   * terminación deja de rechazarse. La auditoría permanente guarda el registro como estaba.
   * @throws ProteccionDeMaternidadInvalida, ProteccionSinCambios, RecursoNoEncontrado
   * @throws ProteccionUsadaEnUnaTerminacion si ya había una autorización y la persona tiene una terminación que protegía.
   */
  ejecutar(
    operador: Operador,
    entrada: { trabajadorId: string; proteccionId: string; autorizacion: AutorizacionJudicial },
  ): Promise<ProteccionDeMaternidadDto> {
    const { unidadDeTrabajo, protecciones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const proteccion = await proteccionDeLaPersona(this.dependencias, entrada);
      const anterior = proteccionADto(proteccion);
      await exigirAutorizacionSinUso(this.dependencias, proteccion);
      proteccion.autorizar(entrada.autorizacion);
      await protecciones.guardar(proteccion);
      await auditoria.registrar({
        recurso: RECURSO_DE_PROTECCION,
        registroId: anterior.id,
        accion: 'autorizar',
        anterior,
      });
      return proteccionADto(proteccion);
    });
  }
}
