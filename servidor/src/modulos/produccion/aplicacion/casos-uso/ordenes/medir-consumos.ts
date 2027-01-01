import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cantidadQueSale } from '../../../dominio/cantidades.js';
import type { Consumo, IngredienteEsperado } from '../../../dominio/consumos.js';
import { aCantidad } from '../../../dominio/decimales.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { ConsumoSolicitado } from '../../dto/orden.dto.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';
import type { RenglonMedido, RenglonPorMedir } from '../../puertos/inventario-para-recetas.js';
import type { SolicitudCompleta } from './lote-preparado.js';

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
  /** Los artículos usados cuya unidad base es de masa, y lo que pesó todo lo usado (diezmilésimas de libra). */
  conPeso: Set<string>;
  pesoUsado: bigint;
}

type Pedido = { operador: Operador; solicitud: SolicitudCompleta; version: VersionDto };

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
    const medidos = await this.consumos(operador, solicitud.consumos);
    return { ...medidos, consumos: ubicarEnLaReceta(medidos.consumos, ingredientes), ingredientes, esperados };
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

  private async consumos(operador: Operador, escritos: ConsumoSolicitado[]) {
    const pedidos = escritos.flatMap(({ articuloId, unidadId, usada, perdida }) =>
      [usada, perdida].map((cantidad) => ({ articuloId, unidadId, cantidad })),
    );
    const medidos = await this.medirTodos(operador, pedidos);
    const conLotes = new Set<string>();
    const conPeso = new Set<string>();
    let pesoUsado = 0n;
    const consumos = escritos.map((escrito, i): Consumo => {
      const [usada, perdida] = [medidos[2 * i]!, medidos[2 * i + 1]!];
      if (usada.manejaLotes) conLotes.add(escrito.articuloId);
      if (usada.masaEnLibras !== null) {
        conPeso.add(escrito.articuloId);
        pesoUsado += aCantidad(usada.masaEnLibras);
      }
      const { renglonId, articuloId, loteId, causa, nota, diferenciaConfirmada } = escrito;
      return {
        ...{ renglonId, articuloId, loteId, causa, nota, diferenciaConfirmada },
        ...{ unidadId: usada.unidadBaseId, esperada: 0n },
        ...{ usada: aCantidad(usada.cantidadBase), perdida: aCantidad(perdida.cantidadBase) },
      };
    });
    return { consumos, conLotes, conPeso, pesoUsado };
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
