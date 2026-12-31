import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LoteYaAnulado, ProductoYaUsado } from '../../../dominio/errores-de-orden.js';
import { OrdenAnulada } from '../../../dominio/eventos.js';
import type { OrdenDto, PermisosDePerdidas, VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { OrdenPorAgregar } from '../../puertos/repositorio-de-ordenes.js';
import { RECURSO_DE_ORDENES, type DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { ordenParaVer } from './recortar-orden.js';

export interface PedidoDeAnulacion {
  ordenId: string;
  motivo: string;
  vista: VistaDeOrdenes;
  permisos: PermisosDePerdidas;
}

export interface OrdenAnuladaConAvisos {
  orden: OrdenDto;
  avisos: string[];
}

const esFaltaDeExistencia = (error: unknown): error is Error =>
  error instanceof Error && (error as { codigo?: string }).codigo === 'existencia_negativa';

/** Con «se perdió todo» el lote no dio nada: el producto de la receta igual se bloquea. */
function articulosDe({ consumos, productos }: OrdenPorAgregar, productoDeLaReceta: string | null): string[] {
  const ids = [...consumos, ...productos].map((uno) => uno.articuloId);
  return [...new Set(productoDeLaReceta ? [...ids, productoDeLaReceta] : ids)];
}

export class AnularOrden {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  /**
   * Deshace las puestas al día, las pérdidas, la entrada y la salida, en ese orden; si algo no se puede, no se anula nada.
   * @throws RecursoNoEncontrado, LoteYaAnulado, ProductoYaUsado, MesCerrado, AccesoDenegado.
   */
  ejecutar(operador: Operador, pedido: PedidoDeAnulacion): Promise<OrdenAnuladaConAvisos> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, publicadorDeEventos } = this.dependencias;
    const { ordenId, motivo, vista } = pedido;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardada = await repositorio.bloquear(ordenId);
      const anterior = guardada && (await consultas.obtener(ordenId));
      if (!guardada || !anterior) throw new RecursoNoEncontrado('El lote');
      if (guardada.orden.estado === 'anulada') throw new LoteYaAnulado();
      await this.deshacerCostos(operador, ordenId, guardada.orden.numero);
      // Anulado antes de mover nada: lo que cambie de aquí en adelante ya no es una diferencia de este lote.
      const hoy = await this.dependencias.reloj.hoy(operador);
      await repositorio.anular(ordenId, { usuarioId: operador.usuarioId, motivo, fecha: hoy });
      const avisos = await this.deshacer(operador, guardada, { ...pedido, productoDeLaReceta: anterior.articuloId });
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_ORDENES, registroId: ordenId, accion: 'anular' as const },
        ...{ anterior, motivo },
      });
      const { fecha } = guardada.orden;
      await publicadorDeEventos.publicar([new OrdenAnulada({ empresaId: operador.empresaId, ordenId, fecha })]);
      return { orden: ordenParaVer((await consultas.obtener(ordenId))!, vista), avisos };
    });
  }

  /** Primero las puestas al día, de la última a la primera (§7.4). */
  private async deshacerCostos(operador: Operador, ordenId: string, numero: number): Promise<void> {
    const motivo = `Se anuló el lote n.º ${numero}`;
    for (const actualizacionId of await this.dependencias.costos.vigentesDe(ordenId)) {
      await this.dependencias.deshacedor.deshacer(operador, { actualizacionId, motivo });
    }
  }

  private async deshacer(
    operador: Operador,
    guardada: OrdenPorAgregar,
    { permisos, vista, productoDeLaReceta }: PedidoDeAnulacion & { productoDeLaReceta: string | null },
  ): Promise<string[]> {
    const { inventario } = this.dependencias;
    const { orden, ajusteIds } = guardada;
    await inventario.exigirMesAbierto(operador, orden.fecha);
    await inventario.tomarCandados(operador, { articuloIds: articulosDe(guardada, productoDeLaReceta), ajusteIds });
    const motivo = `Se anuló el lote n.º ${orden.numero}`;
    const avisos: string[] = [];
    for (const ajusteId of ajusteIds) {
      const datos = { ajusteId, motivo, puedeAnular: permisos.puedeAnular };
      avisos.push(...(await inventario.anularPerdida(operador, datos)).avisos);
    }
    await this.anularDocumentos(operador, orden, motivo);
    return vista.verCostos ? [...new Set(avisos)] : [];
  }

  private async anularDocumentos(operador: Operador, orden: OrdenPorAgregar['orden'], motivo: string): Promise<void> {
    const { inventario } = this.dependencias;
    const origen = { modulo: 'produccion', documentoId: orden.id };
    if (orden.documentoDeEntradaId) {
      try {
        await inventario.anularDocumento(operador, { origen, clase: 'entrada_de_produccion', motivo });
      } catch (error) {
        if (esFaltaDeExistencia(error)) throw new ProductoYaUsado(error.message);
        throw error;
      }
    }
    if (orden.documentoDeSalidaId) {
      await inventario.anularDocumento(operador, { origen, clase: 'salida_a_produccion', motivo });
    }
  }
}
