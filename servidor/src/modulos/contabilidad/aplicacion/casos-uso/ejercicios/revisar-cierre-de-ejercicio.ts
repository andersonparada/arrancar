import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDelEjercicioDto } from '../../dto/ejercicio.dto.js';
import { ArmadorDelCierre } from './armador-del-cierre.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';
import { aRevisionDelEjercicio } from './dtos-de-ejercicios.js';

/**
 * Lo que se ve antes de cerrar un año (`ejercicios.cerrar`): reprocesa lo pendiente y arma los faltantes, los hallazgos
 * y la vista previa de las partidas, con su huella. No cierra nada.
 */
export class RevisarCierreDeEjercicio {
  private readonly armador: ArmadorDelCierre;

  constructor(private readonly dependencias: DependenciasDeEjercicios) {
    this.armador = new ArmadorDelCierre(dependencias);
  }

  /** @throws ContabilidadSinIniciar, PeriodoAnteriorAlInicio */
  ejecutar(
    operador: Operador,
    ejercicio: number,
    { veCifras }: { veCifras: boolean },
  ): Promise<RevisionDelEjercicioDto> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      return aRevisionDelEjercicio(ejercicio, await this.armador.armar(operador, ejercicio), veCifras);
    });
  }
}
