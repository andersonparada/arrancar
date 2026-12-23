import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CambioDeControlDto } from '../../dto/cambio-de-control.dto.js';
import type { ConsultasDeCambiosDeControles } from '../../puertos/consultas-de-cambios-de-controles.js';

/**
 * Quién apagó o cambió por última vez cada control de las aprobaciones y por qué: quien aprueba lo ve aunque no pueda
 * entrar a Configuración.
 */
export class UltimosCambiosDeControles {
  constructor(
    private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; cambios: ConsultasDeCambiosDeControles },
  ) {}

  ejecutar(operador: Operador): Promise<CambioDeControlDto[]> {
    const { unidadDeTrabajo, cambios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => cambios.ultimosDeAprobacion(operador.empresaId));
  }
}
