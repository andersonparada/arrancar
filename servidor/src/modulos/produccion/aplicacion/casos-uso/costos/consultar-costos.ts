import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CostosDto } from '../../dto/costos.dto.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import { lotesPorPonerAlDia } from './grupos-de-ajuste.js';

/** Lo que falta poner al día y lo ya puesto, de los lotes que se ven. */
export class ConsultarCostos {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  ejecutar(operador: Operador, { veTodasLasBodegas }: { veTodasLasBodegas: boolean }): Promise<CostosDto> {
    const { unidadDeTrabajo, costos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      veTodasLasBodegas,
      pendientes: (await lotesPorPonerAlDia(this.dependencias, operador)).map(({ montoCentavos, ...lote }) => ({
        ...lote,
        monto: deCentavos(montoCentavos),
      })),
      actualizaciones: (await costos.actualizaciones()).map(({ montoCentavos, ...actualizacion }) => ({
        ...actualizacion,
        monto: deCentavos(montoCentavos),
      })),
    }));
  }
}
