import { CorreccionNoEncontrada } from '../../errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPedida } from '../../../dominio/correccion.js';
import { correccionSegunLaVista, type CorreccionDto, type VistaDeCorrecciones } from '../../dto/correccion.dto.js';
import type { CorreccionGuardada } from '../../puertos/repositorio-de-correcciones.js';
import { RECURSO_DE_CORRECCIONES, type DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';

export interface PedidoDeResolucion {
  correccionId: string;
  motivo: string;
}

abstract class ResolverSinAplicar {
  constructor(protected readonly dependencias: DependenciasDeCorrecciones) {}

  /** @throws CorreccionNoEncontrada, CorreccionNoPendiente. */
  ejecutar(operador: Operador, pedido: PedidoDeResolucion, vista: VistaDeCorrecciones): Promise<CorreccionDto> {
    const { unidadDeTrabajo, correcciones, reloj, auditoria } = this.dependencias;
    const { correccionId, motivo } = pedido;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await correcciones.buscar(correccionId, { bloquear: true });
      if (!anterior || !this.puede(operador, anterior)) throw new CorreccionNoEncontrada();
      exigirPedida(anterior.estado);
      const resolucion = { usuarioId: operador.usuarioId, motivo, fecha: await reloj.hoy(operador) };
      await this.resolver(correccionId, resolucion);
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_CORRECCIONES, registroId: correccionId, accion: this.accion },
        ...{ anterior, motivo },
      });
      return correccionSegunLaVista((await correcciones.buscar(correccionId))!, vista);
    });
  }

  protected abstract readonly accion: 'descartar' | 'anular';
  protected abstract puede(operador: Operador, correccion: CorreccionGuardada): boolean;
  protected abstract resolver(
    id: string,
    resolucion: { usuarioId: string; motivo: string; fecha: string },
  ): Promise<void>;
}

/** La rechaza quien aprueba, con su motivo. */
export class RechazarCorreccion extends ResolverSinAplicar {
  protected readonly accion = 'descartar';
  protected puede = () => true;
  protected resolver = (id: string, resolucion: { usuarioId: string; motivo: string; fecha: string }) =>
    this.dependencias.correcciones.rechazar(id, resolucion);
}

/** La retira quien la pidió, mientras esté pendiente. */
export class RetirarCorreccion extends ResolverSinAplicar {
  protected readonly accion = 'anular';
  protected puede = (operador: Operador, correccion: CorreccionGuardada) => correccion.creadoPor === operador.usuarioId;
  protected resolver = (id: string, resolucion: { usuarioId: string; motivo: string; fecha: string }) =>
    this.dependencias.correcciones.anular(id, resolucion);
}
