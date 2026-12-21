import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirMotivo } from '../../../dominio/reglas-de-proteccion-de-maternidad.js';
import {
  copiaDe,
  exigirQueSigaProtegiendoLasTerminaciones,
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
   * @throws ProteccionUsadaEnUnaTerminacion si el registro protegía la fecha de fin de una terminación hecha.
   */
  ejecutar(operador: Operador, entrada: { trabajadorId: string; proteccionId: string; motivo: string }): Promise<void> {
    const motivo = exigirMotivo(entrada.motivo);
    const { unidadDeTrabajo, protecciones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const proteccion = await proteccionDeLaPersona(this.dependencias, entrada);
      const anterior = proteccionADto(proteccion);
      const antes = copiaDe(proteccion);
      proteccion.anular(new Date().toISOString());
      await exigirQueSigaProtegiendoLasTerminaciones(this.dependencias, { antes, despues: proteccion });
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
