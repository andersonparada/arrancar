import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  inicios: RepositorioInicios;
}

/**
 * Responde a Cultivos y a Activos fijos (`contabilidad.fecha_de_inicio`): la fecha de inicio de la contabilidad de la
 * empresa y, si las aperturas están armadas, cuándo se armaron; `null` si todavía no tiene inicio. Solo lee.
 */
export class ResponderFechaDeInicio {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<{ fecha: string; aperturaArmadaEn?: string } | null> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener();
      if (!inicio) return null;
      const armada = inicio.armadaEn;
      return { fecha: inicio.fecha, ...(armada ? { aperturaArmadaEn: armada.toISOString() } : {}) };
    });
  }
}
