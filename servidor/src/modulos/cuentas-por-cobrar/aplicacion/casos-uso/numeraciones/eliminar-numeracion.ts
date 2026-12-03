import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NumeracionUsada } from '../../../dominio/numeracion-de-control.js';
import {
  exigirAlcanceDeLaCaja,
  numeracionParaActualizar,
  type DependenciasDeNumeraciones,
} from './dependencias-de-numeraciones.js';

export class EliminarNumeracion {
  constructor(private readonly dependencias: DependenciasDeNumeraciones) {}

  /**
   * Solo sin documentos; queda en la auditoría con cómo estaba. Su prefijo queda libre y su correlativo, sin uso: una
   * numeración nueva tiene una clave nueva y empieza donde se diga.
   * @throws RecursoNoEncontrado, CajaNoEncontrada, AccesoDenegado o NumeracionUsada.
   */
  ejecutar(operador: Operador, numeracionId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const numeracion = await numeracionParaActualizar(repositorio, numeracionId);
      await exigirAlcanceDeLaCaja(this.dependencias, operador, numeracion.instantanea().cajaId);
      if (await repositorio.enUso(numeracion.id)) {
        throw new NumeracionUsada('La numeración ya tiene documentos y no se puede eliminar: inactívela.');
      }
      const anterior = await consultas.obtener(numeracionId);
      await repositorio.eliminar(numeracion);
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.numeraciones',
        registroId: numeracionId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
