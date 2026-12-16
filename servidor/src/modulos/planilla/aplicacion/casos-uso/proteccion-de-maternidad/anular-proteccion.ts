import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirMotivo } from '../../../dominio/reglas-de-proteccion-de-maternidad.js';
import {
  proteccionADto,
  proteccionDeLaPersona,
  RECURSO_DE_PROTECCION,
  type DependenciasDeProteccion,
} from './dependencias-de-proteccion.js';

export class AnularProteccion {
  constructor(private readonly dependencias: DependenciasDeProteccion) {}

  /**
   * Anula un registro hecho por error: no se borra, se conserva anulado. El motivo es obligatorio (no se escriben
   * diagnósticos ni datos médicos) y la auditoría permanente guarda el registro como estaba.
   * @throws MotivoDeProteccionRequerido, ProteccionSinCambios, RecursoNoEncontrado
   */
  ejecutar(operador: Operador, entrada: { trabajadorId: string; proteccionId: string; motivo: string }): Promise<void> {
    const motivo = exigirMotivo(entrada.motivo);
    const { unidadDeTrabajo, protecciones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const proteccion = await proteccionDeLaPersona(this.dependencias, entrada);
      const anterior = proteccionADto(proteccion);
      proteccion.anular(new Date().toISOString());
      await protecciones.guardar(proteccion);
      await auditoria.registrar({
        recurso: RECURSO_DE_PROTECCION,
        registroId: anterior.id,
        accion: 'anular',
        anterior,
        motivo,
      });
    });
  }
}
