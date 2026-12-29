import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ActualizacionYaAnulada } from '../../../dominio/errores-de-costos.js';
import { ActualizacionAnulada } from '../../../dominio/eventos.js';
import { HaceFaltaVerTodasLasBodegas } from '../../errores.js';
import { RECURSO_DE_COSTOS, type DependenciasDeCostos } from './dependencias-de-costos.js';

export interface PedidoDeDeshacer {
  actualizacionId: string;
  motivo: string;
}

/** Deshace una puesta al día: anula su ajuste de costo y sus diferencias vuelven a quedar pendientes. */
export class DeshacedorDeActualizaciones {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /** Dentro de la unidad de trabajo de quien lo pide. @throws RecursoNoEncontrado, ActualizacionYaAnulada, MesCerrado. */
  async deshacer(operador: Operador, { actualizacionId, motivo }: PedidoDeDeshacer): Promise<void> {
    const { costos, inventario, auditoria, publicadorDeEventos } = this.dependencias;
    const antes = await costos.actualizacion(actualizacionId);
    if (!antes) throw new RecursoNoEncontrado('La puesta al día');
    await costos.bloquear(antes.ordenId);
    const actual = (await costos.actualizacion(actualizacionId))!;
    if (actual.estado === 'anulada') throw new ActualizacionYaAnulada();
    await inventario.anularDocumento(operador, {
      origen: { modulo: 'produccion', documentoId: actualizacionId },
      clase: actual.montoCentavos > 0 ? 'costo_adicional' : 'rebaja_de_costo',
      motivo,
    });
    await costos.anular(actualizacionId, { usuarioId: operador.usuarioId, motivo });
    const { montoCentavos, ...resto } = actual;
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_COSTOS, registroId: actualizacionId, accion: 'anular' as const, motivo },
      anterior: { ...resto, monto: deCentavos(montoCentavos) },
    });
    const { ordenId, fecha } = actual;
    await publicadorDeEventos.publicar([
      new ActualizacionAnulada({ empresaId: operador.empresaId, actualizacionId, ordenId, fecha }),
    ]);
  }
}

export class DeshacerActualizacion {
  constructor(
    private readonly dependencias: DependenciasDeCostos,
    private readonly deshacedor = new DeshacedorDeActualizaciones(dependencias),
  ) {}

  /** @throws HaceFaltaVerTodasLasBodegas y lo de `DeshacedorDeActualizaciones`. */
  ejecutar(operador: Operador, pedido: PedidoDeDeshacer & { veTodasLasBodegas: boolean }): Promise<void> {
    if (!pedido.veTodasLasBodegas) throw new HaceFaltaVerTodasLasBodegas();
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.deshacedor.deshacer(operador, pedido));
  }
}
