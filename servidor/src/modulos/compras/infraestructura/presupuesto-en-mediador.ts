import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/presupuestos-pedido.contratos.js';
import type { ConsultaDeDisponible, RubroExcedido } from '../../core/contratos/presupuestos-pedido.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { PresupuestoDeLaOrden } from '../aplicacion/puertos/presupuesto-de-la-orden.js';

export class PresupuestoDeLaOrdenEnMediador implements PresupuestoDeLaOrden {
  async excedidos(operador: Operador, consulta: ConsultaDeDisponible): Promise<RubroExcedido[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'presupuestos.disponible', consulta);
    return respuestas.flatMap(({ respuesta }) => respuesta.excedidos);
  }
}
