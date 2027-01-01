import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCantidad } from '../../../dominio/decimales.js';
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

type FaltaDeExistencia = Error & { detalles?: { articuloId?: string; faltante?: string } };

const esFaltaDeExistencia = (error: unknown): error is FaltaDeExistencia =>
  error instanceof Error && (error as { codigo?: string }).codigo === 'existencia_negativa';

/** Sin los ceros de sobra: `45.0000` es «45». */
const legible = (cantidad: string) => cantidad.replace(/\.?0+$/, '');

/** Con varios productos se dice cuál falta y cuánto. */
function productoYaUsado(error: FaltaDeExistencia, guardada: OrdenPorAgregar, anterior: OrdenDto) {
  const { articuloId, faltante } = error.detalles ?? {};
  const posicion = guardada.productos.findIndex((producto) => producto.articuloId === articuloId);
  const falta = anterior.productos?.[posicion];
  if (guardada.orden.rinde !== 'varios' || !falta || !faltante) return new ProductoYaUsado(error.message);
  const faltan = legible(deCantidad(BigInt(faltante)));
  return new ProductoYaUsado(
    `Ya no están completas las ${legible(falta.cantidadEnBase)} de «${falta.articuloNombre}» ` +
      `(${falta.unidadBaseNombre}): faltan ${faltan}.`,
  );
}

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
      await this.tomarCandados(operador, guardada, anterior.articuloId);
      await this.exigirQueNoSeHayaContado(operador, guardada);
      await this.deshacerCambios(operador, ordenId, guardada.orden.numero);
      // Anulado antes de mover nada: lo que cambie de aquí en adelante ya no es una diferencia de este lote.
      const hoy = await this.dependencias.reloj.hoy(operador);
      await repositorio.anular(ordenId, { usuarioId: operador.usuarioId, motivo, fecha: hoy });
      const avisos = await this.deshacer(operador, guardada, { ...pedido, anterior });
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_ORDENES, registroId: ordenId, accion: 'anular' as const },
        ...{ anterior, motivo },
      });
      const { fecha } = guardada.orden;
      await publicadorDeEventos.publicar([new OrdenAnulada({ empresaId: operador.empresaId, ordenId, fecha })]);
      return { orden: ordenParaVer((await consultas.obtener(ordenId))!, vista), avisos };
    });
  }

  /** Todos de una vez y antes de mover nada, también los de deshacer costos: así no se cruza con una venta. */
  private async tomarCandados(operador: Operador, guardada: OrdenPorAgregar, productoDeLaReceta: string | null) {
    const { inventario } = this.dependencias;
    await inventario.exigirMesAbierto(operador, guardada.orden.fecha);
    const articuloIds = articulosDe(guardada, productoDeLaReceta);
    await inventario.tomarCandados(operador, { articuloIds, ajusteIds: guardada.ajusteIds });
  }

  /** Anular y volver a anotar no puede saltarse la regla del conteo (D2, O1). */
  private async exigirQueNoSeHayaContado(operador: Operador, { orden, ajusteIds }: OrdenPorAgregar) {
    const lote = await this.dependencias.correcciones.lote(orden.id);
    if (!lote?.productos.length) return;
    await this.dependencias.deCorrecciones.revisarConteos(operador, {
      ...{ fechaDelLote: lote.fecha, anotadoEn: lote.anotadoEn, bodegaDelLote: lote.bodegaDeProductoId },
      articulos: lote.productos.map(({ articuloId }) => ({ articuloId, sentido: 0 as const })),
      ...{ ajustesDelLote: ajusteIds, bloquear: true },
    });
  }

  /** Puestas al día y correcciones de peso mezcladas, de la última a la primera (§7.4 y D2 §7). */
  private async deshacerCambios(operador: Operador, ordenId: string, numero: number): Promise<void> {
    const motivo = `Se anuló el lote n.º ${numero}`;
    const { correcciones, deshacedor, deshacedorDeCorrecciones } = this.dependencias;
    await deshacedorDeCorrecciones.retirarPendiente(operador, ordenId, motivo);
    for (const { tipo, id } of await correcciones.cambiosVigentesDelLote(ordenId)) {
      if (tipo === 'puesta') await deshacedor.deshacer(operador, { actualizacionId: id, motivo });
      else await deshacedorDeCorrecciones.deshacer(operador, id, motivo);
    }
  }

  private async deshacer(
    operador: Operador,
    guardada: OrdenPorAgregar,
    { permisos, vista, anterior }: PedidoDeAnulacion & { anterior: OrdenDto },
  ): Promise<string[]> {
    const { inventario } = this.dependencias;
    const { orden, ajusteIds } = guardada;
    const motivo = `Se anuló el lote n.º ${orden.numero}`;
    const avisos: string[] = [];
    for (const ajusteId of ajusteIds) {
      const datos = { ajusteId, motivo, puedeAnular: permisos.puedeAnular };
      avisos.push(...(await inventario.anularPerdida(operador, datos)).avisos);
    }
    await this.anularDocumentos(operador, { guardada, anterior, motivo });
    return vista.verCostos ? [...new Set(avisos)] : [];
  }

  private async anularDocumentos(
    operador: Operador,
    { guardada, anterior, motivo }: { guardada: OrdenPorAgregar; anterior: OrdenDto; motivo: string },
  ): Promise<void> {
    const { inventario } = this.dependencias;
    const { orden } = guardada;
    const origen = { modulo: 'produccion', documentoId: orden.id };
    if (orden.documentoDeEntradaId) {
      try {
        await inventario.anularDocumento(operador, { origen, clase: 'entrada_de_produccion', motivo });
      } catch (error) {
        if (esFaltaDeExistencia(error)) throw productoYaUsado(error, guardada, anterior);
        throw error;
      }
    }
    if (orden.documentoDeSalidaId) {
      await inventario.anularDocumento(operador, { origen, clase: 'salida_a_produccion', motivo });
    }
  }
}
