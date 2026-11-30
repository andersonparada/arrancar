import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos, deCentavos } from '../../../dominio/centavos.js';
import { diasDeAntiguedad } from '../../../dominio/cheques-en-circulacion.js';
import type {
  FiltroDeConsumosPorDocumentar,
  ReporteDeConsumosPorDocumentarDto,
} from '../../dto/consumo-por-documentar.dto.js';
import type { ConsultasDeConsumosPorDocumentar } from '../../puertos/consultas-de-consumos-por-documentar.js';

export interface DependenciasDelReporteDeConsumos {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeConsumosPorDocumentar;
  reloj: Reloj;
}

/**
 * Los cargos de tarjeta que se registraron con el concepto «Consumos de tarjeta por documentar» porque nadie tenía su
 * documento al conciliar. Dejan de aparecer cuando se reclasifican (al registrar la factura, marcándolos para Cuentas por
 * pagar y ligándolos, o a un gasto si no habrá factura).
 */
export class ReporteDeConsumosPorDocumentar {
  constructor(private readonly dependencias: DependenciasDelReporteDeConsumos) {}

  ejecutar(operador: Operador, filtro: FiltroDeConsumosPorDocumentar = {}): Promise<ReporteDeConsumosPorDocumentarDto> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const crudos = await consultas.listar(filtro);
      const consumos = crudos.map((consumo) => ({
        ...consumo,
        diasSinDocumentar: diasDeAntiguedad(consumo.fecha, hoy),
      }));
      const total = consumos.reduce((suma, { monto }) => suma + aCentavos(monto), 0);
      return { totalDeConsumos: consumos.length, montoTotal: deCentavos(total), consumos };
    });
  }
}
