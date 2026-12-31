import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CorreccionDeOrden, OrdenDto } from '../../dto/orden.dto.js';
import { OrdenCambiada } from '../../errores.js';
import { armarOrden } from './armar-orden.js';
import { ordenBloqueada, ordenLeida, RECURSO_DE_ORDENES, type DependenciasDeArmado } from './dependencias.js';

export interface PedidoDeCorreccion {
  ordenId: string;
  solicitud: CorreccionDeOrden;
}

export class CorregirOrden {
  constructor(private readonly dependencias: DependenciasDeArmado) {}

  /**
   * En borrador reescribe la orden; vigente, crea una versión nueva y guarda su copia. Lo que ya tenía número deja
   * rastro de cómo estaba.
   * @throws OrdenNoEditable u OrdenCambiada.
   */
  ejecutar(operador: Operador, { ordenId, solicitud }: PedidoDeCorreccion): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      const { version, ...pedida } = solicitud;
      orden.exigirCorregible();
      if (orden.instantanea().version !== version) throw new OrdenCambiada();
      const anterior = await ordenLeida(this.dependencias, ordenId);
      const { datos, lineas, montos } = await armarOrden(this.dependencias, { operador, solicitud: pedida, anterior });
      orden.corregir(datos, montos);
      await repositorio.guardar(orden);
      await repositorio.reemplazarLineas(ordenId, lineas);
      const corregida = await ordenLeida(this.dependencias, ordenId);
      if (corregida.estado === 'vigente') await repositorio.fotografiar(corregida);
      if (orden.estaNumerada)
        await auditoria.registrar({ recurso: RECURSO_DE_ORDENES, registroId: ordenId, accion: 'corregir', anterior });
      return corregida;
    });
  }
}
