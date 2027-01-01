import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaPorComprobar } from '../../../../core/contratos/presupuestos-pedido.contratos.js';
import { avisoDeRubro } from '../../../dominio/aviso-de-presupuesto.js';
import { MEDIDA_DEL_DESTINO } from '../../../dominio/lo-pedido.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import type { ConsultasOrdenes } from '../../puertos/consultas-ordenes.js';
import type { PresupuestoDeLaOrden } from '../../puertos/presupuesto-de-la-orden.js';
import { ordenLeida } from '../ordenes/dependencias.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasOrdenes;
  presupuesto: PresupuestoDeLaOrden;
}

export interface SolicitudDeAviso {
  ordenId: string;
  permisos: ReadonlySet<string>;
}

/** El costo de cada cosa en quetzales, sin el IVA que da crédito. */
function lineasDe(orden: OrdenDto): LineaPorComprobar[] {
  const tipo = Number(orden.tipoDeCambioOficial ?? 1);
  return orden.lineas.map((linea) => ({
    medida: MEDIDA_DEL_DESTINO[linea.destinoDelCosto],
    conceptoId: linea.conceptoId,
    fecha: orden.fechaEsperada ?? orden.fecha,
    sinIvaCentavos: Math.round(aCentavos(linea.costo ?? '0') * tipo),
  }));
}

export class AvisarDelPresupuesto {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * En qué rubros se pasa (o se pasaría) el presupuesto con esta orden. Sin Presupuestos, y en una orden cerrada o
   * anulada, no hay nada que decir.
   * @throws RecursoNoEncontrado si la orden no existe o no es visible.
   */
  ejecutar(operador: Operador, { ordenId, permisos }: SolicitudDeAviso): Promise<{ avisos: string[] }> {
    const { unidadDeTrabajo, presupuesto } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      const orden = await ordenLeida(this.dependencias, ordenId);
      if (orden.estado === 'cerrada' || orden.estado === 'anulada') return { avisos: [] };
      const yaContadas = orden.estado === 'vigente';
      const excedidos = await presupuesto.excedidos(operador, { lineas: lineasDe(orden), yaContadas, permisos });
      return { avisos: excedidos.map((rubro) => avisoDeRubro(rubro, yaContadas)) };
    });
  }
}
