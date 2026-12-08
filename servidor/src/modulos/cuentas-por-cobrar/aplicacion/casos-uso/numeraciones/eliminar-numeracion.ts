import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NumeracionUsada } from '../../../dominio/numeracion-de-control.js';
import {
  exigirAlcanceDeLaCaja,
  numeracionParaActualizar,
  type DependenciasDeNumeraciones,
} from '../../apoyo/numeraciones/dependencias-de-numeraciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class EliminarNumeracion extends CasoDeUsoConFuncion<string, void> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeNumeraciones) {
    super(dependencias.guardia);
  }

  /**
   * Solo sin documentos; queda en la auditoría con cómo estaba. Su prefijo queda libre y su correlativo, sin uso: una
   * numeración nueva tiene una clave nueva y empieza donde se diga.
   * @throws RecursoNoEncontrado, CajaNoEncontrada, AccesoDenegado o NumeracionUsada.
   */
  protected async correr(operador: Operador, numeracionId: string): Promise<void> {
    const { repositorio, consultas, auditoria } = this.dependencias;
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
  }
}
