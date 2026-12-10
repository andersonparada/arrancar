import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LectorDeUmbral } from '../../puertos/lector-de-umbral.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  umbral: LectorDeUmbral;
}

export class ObtenerUmbralDeCapitalizacion {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Atiende la orden `activos-fijos.obtener_umbral_de_capitalizacion` (AFI-9): el umbral de la empresa del operador en
   * centavos, o `null` si es 0 (sin umbral, Inventarios no avisa nada). Sin permiso propio: la ruta de quien pregunta
   * ya lo exige.
   */
  ejecutar(operador: Operador): Promise<{ umbralCentavos: number } | null> {
    const { unidadDeTrabajo, umbral } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const umbralCentavos = await umbral.paraEmpresa(operador);
      return umbralCentavos > 0 ? { umbralCentavos } : null;
    });
  }
}
