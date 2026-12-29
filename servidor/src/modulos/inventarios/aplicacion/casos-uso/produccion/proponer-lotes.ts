import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { salidaVirtual } from '../../../dominio/apartado-por-perdida.js';
import { aMovimientoDeCantidad } from '../../../dominio/costeo/movimientos-del-kardex.js';
import { aDiezmilesimas, deDiezmilesimas } from '../../../dominio/decimales.js';
import {
  disponibleDesde,
  repartirPorGrupos,
  sinVencer,
  type LoteDisponible,
} from '../../../dominio/propuesta-de-lotes.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DependenciasDeProduccion } from './dependencias-de-produccion.js';

type Orden = OrdenesEntreModulos['inventarios.proponer_lotes'];
type Pedido = Orden['datos'];

/**
 * La orden `inventarios.proponer_lotes`: de qué lote sacar cada renglón (primero el que vence antes) y cuánto falta.
 * No mueve nada, pero toma los candados de los artículos: pida en una sola llamada todos los de la operación.
 */
export class ProponerLotes {
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeProduccion) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /** @throws RecursoNoEncontrado (bodega, artículo o unidad), ElementoInactivo, UnidadSinConversion. */
  ejecutar(operador: Operador, pedido: Pedido): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { catalogos, almacen } = this.dependencias;
      if (!(await catalogos.bodega(pedido.bodegaId))) throw new RecursoNoEncontrado('La bodega');
      await almacen.bloquear(pedido.renglones.map((renglon) => renglon.articuloId));
      return { renglones: await this.proponer(pedido) };
    });
  }

  private async proponer(pedido: Pedido): Promise<Orden['respuesta']['renglones']> {
    const renglones = await this.resolutor.enUnidadBase(pedido.renglones);
    const articulos = new Map(renglones.map((renglon) => [renglon.articulo.id, renglon.articulo]));
    const porArticulo = new Map(
      await unoPorUno([...articulos.values()], async (a) => [a.id, await this.disponibles(a, pedido)] as const),
    );
    const repartos = repartirPorGrupos(
      renglones.map(({ articulo, cantidad }, i) => ({
        ...{ articuloId: articulo.id, cantidad },
        grupo: pedido.renglones[i]!.grupo ?? null,
      })),
      porArticulo,
    );
    return repartos.map(({ tomas, faltante }, i) => {
      const lotes = tomas.map((toma) => ({ loteId: toma.loteId, cantidad: deDiezmilesimas(toma.cantidad) }));
      return { articuloId: renglones[i]!.articulo.id, lotes, faltante: deDiezmilesimas(faltante) };
    });
  }

  /** Lo que se puede sacar de cada lote vigente de la bodega, sin lo apartado ni lo que la operación ya tomó. */
  private async disponibles(articulo: ArticuloParaMovimiento, pedido: Pedido): Promise<LoteDisponible[]> {
    const { almacen, lotes } = this.dependencias;
    const movimientos = (await almacen.movimientosVigentes(articulo.id)).map(aMovimientoDeCantidad);
    const apartadas = (await almacen.cantidadesApartadas([articulo.id])).map(salidaVirtual);
    const disponibles = disponibleDesde([...movimientos, ...apartadas], pedido.fecha);
    const candidatos = articulo.manejaLotes
      ? (await lotes.listar(articulo.id)).map((l) => ({ loteId: l.id, fechaDeVencimiento: l.fechaDeVencimiento }))
      : [{ loteId: null, fechaDeVencimiento: null }];
    const conSaldo = candidatos.map((lote) => ({
      ...lote,
      disponible:
        (disponibles.get(`${pedido.bodegaId}|${lote.loteId ?? ''}`) ?? 0n) - tomado(pedido, articulo.id, lote),
    }));
    return sinVencer(conSaldo, pedido.fecha);
  }
}

function tomado(pedido: Pedido, articuloId: string, { loteId }: { loteId: string | null }): bigint {
  return (pedido.yaTomado ?? [])
    .filter((toma) => toma.articuloId === articuloId && toma.loteId === loteId)
    .reduce((suma, toma) => suma + aDiezmilesimas(toma.cantidad), 0n);
}
