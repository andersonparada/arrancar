import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { costoEstimadoPorLabor, type CostoEstimadoDeLabor } from '../../../dominio/dias-de-cuadrilla/costo-estimado.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type { ConsultasDeCostoEstimado, LectorDeReglasDelEstimado } from '../../puertos/puertos-del-estimado.js';

export interface PedidoDeCostoEstimado {
  localidadId: string;
  desde: string;
  hasta: string;
  laboresDelDia: string[];
}

interface Dependencias {
  consultas: ConsultasDeCostoEstimado;
  estimado: LectorDeReglasDelEstimado;
  cifras: Pick<LectorDeCifras, 'parametro'>;
}

/**
 * Lo pendiente de pagar de las labores de las siembras de una finca, por labor y sin decir de quién es (§10.4). Lo pide
 * Cultivos por el mediador y corre en su transacción.
 */
export class CostoEstimadoDeLabores {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(
    operador: Operador,
    { localidadId, desde, hasta, laboresDelDia }: PedidoDeCostoEstimado,
  ): Promise<CostoEstimadoDeLabor[]> {
    const { consultas, estimado } = this.dependencias;
    const pedidas = new Set(laboresDelDia);
    const todas = await consultas.pendientes(localidadId, desde, hasta);
    const filas = todas.filter(({ laborDelDiaId }) => pedidas.has(laborDelDiaId));
    if (filas.length === 0) return [];
    const mensuales = await this.bonificaciones(filas.map(({ fecha }) => fecha));
    const conBonificacion = filas.map((fila) => ({ ...fila, bonificacionMensualCentavos: mensuales.get(fila.fecha)! }));
    return costoEstimadoPorLabor(conBonificacion, (await estimado.reglas(operador)).divisorDelSeptimo);
  }

  private async bonificaciones(fechas: string[]): Promise<Map<string, number>> {
    const mensuales = new Map<string, number>();
    for (const fecha of new Set(fechas)) {
      const { valor } = await this.dependencias.cifras.parametro('bonificacion_incentivo_mensual', fecha);
      mensuales.set(fecha, aCentavos(valor));
    }
    return mensuales;
  }
}
