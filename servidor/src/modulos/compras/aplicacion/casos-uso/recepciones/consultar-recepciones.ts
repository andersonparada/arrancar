import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenNoEditable } from '../../../dominio/errores.js';
import type { PorRecibirDto, RecepcionDto } from '../../dto/recepcion.dto.js';
import { ordenLeida } from '../ordenes/dependencias.js';
import type { DependenciasDeRecepciones } from './dependencias.js';

export class ListarRecepcionesDeOrden {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /** @throws RecursoNoEncontrado si la orden no existe o no es visible. */
  ejecutar(operador: Operador, ordenId: string): Promise<RecepcionDto[]> {
    const { unidadDeTrabajo, consultasDeRecepciones } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      await ordenLeida(this.dependencias, ordenId);
      return consultasDeRecepciones.deLaOrden(ordenId);
    });
  }
}

export class ObtenerLoPorRecibir {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /** @throws RecursoNoEncontrado, OrdenNoEditable. */
  ejecutar(operador: Operador, ordenId: string): Promise<PorRecibirDto> {
    const { unidadDeTrabajo, consultasDeRecepciones } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      const orden = await ordenLeida(this.dependencias, ordenId);
      if (!orden.acciones.recibir) throw new OrdenNoEditable('Solo se recibe de una orden enviada.');
      return consultasDeRecepciones.paraRecibir(orden);
    });
  }
}
