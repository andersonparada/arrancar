import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';

/** La pregunta `bancos.conciliada_hasta` de otro módulo. */
export class ConsultarConciliadaHasta {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasMovimientos }) {}

  ejecutar(operador: Operador, { cuentaBancariaId }: { cuentaBancariaId: string }) {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      conciliadaHasta: await consultas.conciliadaHasta(cuentaBancariaId),
    }));
  }
}
