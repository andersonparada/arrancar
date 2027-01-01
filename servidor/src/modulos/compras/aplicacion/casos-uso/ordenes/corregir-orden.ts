import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirCorreccionCompatible } from '../../../dominio/lo-recibido.js';
import type { CorreccionDeOrden, OrdenDto, SolicitudDeOrden } from '../../dto/orden.dto.js';
import { armarOrden } from './armar-orden.js';
import {
  exigirRevisionVista,
  ordenBloqueada,
  ordenLeida,
  RECURSO_DE_ORDENES,
  cancelarCorreos,
  type DependenciasDeCorregir,
} from './dependencias.js';

export interface PedidoDeCorreccion {
  ordenId: string;
  solicitud: CorreccionDeOrden;
}

export class CorregirOrden {
  constructor(private readonly dependencias: DependenciasDeCorregir) {}

  /** Lo que la corrección no puede cambiar de lo que ya llegó. */
  private async exigirCompatible(anterior: OrdenDto, pedida: SolicitudDeOrden): Promise<void> {
    const recepciones = await this.dependencias.repositorio.referenciasDeRecepciones(anterior.id);
    exigirCorreccionCompatible({ anterior, nueva: pedida, recepciones });
  }

  /**
   * En borrador reescribe la orden; vigente, crea una versión nueva y guarda su copia. Lo que ya tenía número deja
   * rastro de cómo estaba.
   * @throws OrdenNoEditable u OrdenCambiada.
   */
  ejecutar(operador: Operador, { ordenId, solicitud }: PedidoDeCorreccion): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const seguirIgual = await this.dependencias.loFacturado.tomar(operador, ordenId);
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      await seguirIgual();
      const { revision, ...pedida } = solicitud;
      orden.exigirCorregible();
      exigirRevisionVista(orden, revision);
      const anterior = await ordenLeida(this.dependencias, ordenId);
      await this.exigirCompatible(anterior, pedida);
      const { datos, lineas, montos } = await armarOrden(this.dependencias, { operador, solicitud: pedida, anterior });
      orden.corregir(datos, montos);
      await repositorio.guardar(orden);
      await repositorio.reemplazarLineas(ordenId, lineas);
      const corregida = await ordenLeida(this.dependencias, ordenId);
      if (corregida.estado === 'vigente') {
        await repositorio.fotografiar(corregida);
        // El correo de la versión anterior que aún espera en la cola diría algo que ya no es.
        await cancelarCorreos(this.dependencias, operador, { ordenId, motivo: 'La orden se corrigió.' });
      }
      if (orden.estaNumerada)
        await auditoria.registrar({ recurso: RECURSO_DE_ORDENES, registroId: ordenId, accion: 'corregir', anterior });
      return corregida;
    });
  }
}
