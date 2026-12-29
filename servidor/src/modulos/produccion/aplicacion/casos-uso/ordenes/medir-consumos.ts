import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cantidadQueSale } from '../../../dominio/cantidades.js';
import type { Consumo, IngredienteEsperado } from '../../../dominio/consumos.js';
import { aCantidad } from '../../../dominio/decimales.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { ConsumoSolicitado, SolicitudDeOrden } from '../../dto/orden.dto.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';
import type { RenglonMedido, RenglonPorMedir } from '../../puertos/inventario-para-recetas.js';

/** Lo que debía salir de un artículo para lo preparado, ya en su unidad base. */
export interface Esperado extends RenglonMedido {
  renglonId: string;
  principal: boolean;
}

export interface ConsumosMedidos {
  consumos: Consumo[];
  ingredientes: IngredienteEsperado[];
  esperados: Esperado[];
  /** Los artículos que se llevan por lotes. */
  conLotes: Set<string>;
}

type Pedido = { operador: Operador; solicitud: SolicitudDeOrden; version: VersionDto };

export class MedidorDeConsumos {
  constructor(private readonly inventario: InventarioParaOrdenes) {}

  async medir({ operador, solicitud, version }: Pedido): Promise<ConsumosMedidos> {
    const esperados = await this.esperados(operador, version, solicitud.cantidadPreparada);
    const ingredientes = version.renglones.map((renglon) => ({
      renglonId: renglon.id,
      nombre: renglon.nombre,
      esperadas: new Map(
        esperados.filter((e) => e.renglonId === renglon.id).map((e) => [e.articuloId, aCantidad(e.cantidadBase)]),
      ),
    }));
    const conLotes = new Set<string>();
    const consumos = await this.consumos(operador, solicitud.consumos, conLotes);
    return { consumos: ubicarEnLaReceta(consumos, ingredientes), ingredientes, esperados, conLotes };
  }

  private async esperados(operador: Operador, version: VersionDto, preparada: string): Promise<Esperado[]> {
    const tanda = { preparada, rendimiento: version.rendimiento };
    const pedidos = version.renglones.flatMap(({ id, veces, articulos }) =>
      articulos.map((a) => ({
        ...{ renglonId: id, principal: a.principal, articuloId: a.articuloId, unidadId: a.unidadId },
        cantidad: cantidadQueSale({ ...a, veces }, tanda),
      })),
    );
    const medidos = await this.medirTodos(operador, pedidos);
    return pedidos.map(({ renglonId, principal }, i) => ({ ...medidos[i]!, renglonId, principal }));
  }

  private medirTodos(operador: Operador, renglones: RenglonPorMedir[]): Promise<RenglonMedido[]> {
    return renglones.length ? this.inventario.medir(operador, renglones, true) : Promise.resolve([]);
  }

  private async consumos(operador: Operador, escritos: ConsumoSolicitado[], conLotes: Set<string>) {
    const pedidos = escritos.flatMap(({ articuloId, unidadId, usada, perdida }) =>
      [usada, perdida].map((cantidad) => ({ articuloId, unidadId, cantidad })),
    );
    const medidos = await this.medirTodos(operador, pedidos);
    return escritos.map((escrito, i): Consumo => {
      const [usada, perdida] = [medidos[2 * i]!, medidos[2 * i + 1]!];
      if (usada.manejaLotes) conLotes.add(escrito.articuloId);
      const { renglonId, articuloId, loteId, causa, nota, diferenciaConfirmada } = escrito;
      return {
        ...{ renglonId, articuloId, loteId, causa, nota, diferenciaConfirmada },
        ...{ unidadId: usada.unidadBaseId, esperada: 0n },
        ...{ usada: aCantidad(usada.cantidadBase), perdida: aCantidad(perdida.cantidadBase) },
      };
    });
  }
}

/** Lo que no es de su ingrediente queda como agregado; lo esperado se anota una vez por ingrediente. */
function ubicarEnLaReceta(consumos: Consumo[], ingredientes: IngredienteEsperado[]): Consumo[] {
  const anotados = new Set<string>();
  return consumos.map((consumo) => {
    const suyo = ingredientes.find((i) => i.renglonId === consumo.renglonId && i.esperadas.has(consumo.articuloId));
    if (!suyo) return { ...consumo, renglonId: null };
    const primero = !anotados.has(suyo.renglonId);
    anotados.add(suyo.renglonId);
    return { ...consumo, esperada: primero ? suyo.esperadas.get(consumo.articuloId)! : 0n };
  });
}
