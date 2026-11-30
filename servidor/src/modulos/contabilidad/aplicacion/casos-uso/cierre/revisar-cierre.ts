import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { mesesHasta } from '../../../dominio/cierre/calendario-de-cierre.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { RevisionDelCierreDto } from '../../dto/cierre.dto.js';
import { ArmadorDeRevision } from './armador-de-revision.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import { aRevisionDto } from './dtos-de-cierre.js';

/**
 * Lo que se ve antes de cerrar un mes (`periodos.cerrar`): primero reprocesa los hechos pendientes y luego arma la
 * lista de control (§3.7) con su huella. No cierra nada ni guarda la revisión.
 */
export class RevisarCierre {
  private readonly armador: ArmadorDeRevision;

  constructor(private readonly dependencias: DependenciasDeCierre) {
    this.armador = new ArmadorDeRevision(dependencias);
  }

  /** @throws ContabilidadSinIniciar, PeriodoAnteriorAlInicio si el mes termina antes del inicio de la contabilidad. */
  ejecutar(operador: Operador, clave: ClaveDePeriodo): Promise<RevisionDelCierreDto> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      const inicio = await inicios.obtener('compartido');
      if (!inicio) throw new ContabilidadSinIniciar();
      mesesHasta(clave, inicio.fecha);
      return aRevisionDto(await this.armador.armar(operador, clave));
    });
  }
}
