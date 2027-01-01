import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltrosDeOrdenes, VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { pesosDeLaFicha } from './pesos-del-lote.js';
import { ordenParaVer } from './recortar-orden.js';

export class ListarOrdenes {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador, filtros: FiltrosDeOrdenes) {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtros));
  }
}

export class ObtenerOrden {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  /** @throws RecursoNoEncontrado si no existe o no se ven sus dos bodegas. */
  ejecutar(operador: Operador, { ordenId, vista }: { ordenId: string; vista: VistaDeOrdenes }) {
    const { unidadDeTrabajo, consultas, inventario } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await consultas.obtener(ordenId);
      if (!orden) throw new RecursoNoEncontrado('El lote');
      const pesos = await pesosDeLaFicha(inventario, operador, orden);
      return ordenParaVer({ ...orden, pesos }, vista);
    });
  }
}
