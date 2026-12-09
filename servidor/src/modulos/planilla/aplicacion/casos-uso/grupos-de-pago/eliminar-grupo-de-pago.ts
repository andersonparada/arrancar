import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { grupoDePagoExistente, type DependenciasDeGruposDePago } from './dependencias-de-grupos-de-pago.js';

export class EliminarGrupoDePago {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeGruposDePago,
      'unidadDeTrabajo' | 'repositorio' | 'consultas' | 'auditoria'
    >,
  ) {}

  /**
   * Solo sin trabajadores ni condiciones: las llaves foráneas son `no action` y la base lo rechaza como recurso en uso;
   * entonces solo queda inactivarlo. Sus accesos se borran con él. Queda en la auditoría permanente.
   * @throws RecursoNoEncontrado si no existe o el usuario no lo ve.
   * @throws RecursoEnUso si un trabajador o una condición lo usa.
   */
  ejecutar(operador: Operador, grupoDePagoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupoDePago = await grupoDePagoExistente(repositorio, grupoDePagoId);
      const anterior = await consultas.obtener(grupoDePagoId);
      await repositorio.eliminar(grupoDePago);
      await auditoria.registrar({
        recurso: 'planilla.grupos-de-pago',
        registroId: grupoDePagoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
