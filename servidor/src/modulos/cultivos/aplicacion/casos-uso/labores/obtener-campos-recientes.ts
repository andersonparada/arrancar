import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CamposRecientesDto, VistaDeCostos } from '../../dto/labor.dto.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';

export class ObtenerCamposRecientes {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * Lo que el usuario usó en los últimos 30 días, para registrar rápido desde el campo. Sin `costos.ver` el
   * porcentaje del presupuesto va vacío.
   */
  ejecutar(operador: Operador, vista: Pick<VistaDeCostos, 'verCostos'>): Promise<CamposRecientesDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const recientes = await consultas.recientes(operador.usuarioId);
      if (vista.verCostos) return recientes;
      return {
        ...recientes,
        ciclos: recientes.ciclos.map((ciclo) => ({ ...ciclo, porcentajeDelPresupuesto: null })),
      };
    });
  }
}
