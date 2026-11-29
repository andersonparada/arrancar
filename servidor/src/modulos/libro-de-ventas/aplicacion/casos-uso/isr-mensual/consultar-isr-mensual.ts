import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { ultimoDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { avisosDelIsr } from '../../../dominio/isr-mensual/avisos-del-isr.js';
import { dtoDelIsr, type IsrMensualDto } from '../../dto/isr-mensual.dto.js';
import type { RepositorioDePagosDeIsr, VencimientosDelIsr } from '../../puertos/puertos-del-isr.js';
import { periodoDelLibro } from '../libro/armar-libro.js';
import { isrDelPeriodo, type DependenciasDelCalculoDelIsr } from './isr-del-periodo.js';

interface Dependencias extends DependenciasDelCalculoDelIsr {
  unidadDeTrabajo: UnidadDeTrabajo;
  pagos: RepositorioDePagosDeIsr;
  vencimientos: VencimientosDelIsr;
  reloj: Reloj;
}

/**
 * Los datos para el ISR mensual del opcional simplificado (§7.6, V-6): cada factura y nota del mes de emisión con su
 * base, «sujeta a retención» o «pago directo», el impuesto del pago directo, el vencimiento y los avisos.
 */
export class ConsultarIsrMensual {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, periodo: string): Promise<IsrMensualDto> {
    const primerDia = periodoDelLibro(periodo);
    const { unidadDeTrabajo, pagos, vencimientos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const calculado = await isrDelPeriodo(this.dependencias, operador, primerDia);
      const pagado = await pagos.vigenteDe(primerDia, false);
      const resultado = calculado.aplica ? calculado.resultado : null;
      const avisos = resultado
        ? avisosDelIsr({
            filas: resultado.filas,
            mesCerrado: (await reloj.hoy(operador)) > ultimoDiaDelMes(primerDia),
            pagado: pagado?.foto.documentos ?? null,
          })
        : [];
      const vencimiento = await vencimientos.vencimientoDe(primerDia);
      return dtoDelIsr({ periodo: primerDia, aplica: calculado.aplica, resultado, vencimiento, pagado, avisos });
    });
  }
}
