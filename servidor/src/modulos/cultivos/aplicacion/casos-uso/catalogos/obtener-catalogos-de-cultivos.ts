import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CatalogosDeCultivosDto, CicloParaLaborDto, ProductosDeCicloDto } from '../../dto/catalogos.dto.js';
import type { ConsultasDeBodegasParaCosechar } from '../../puertos/consultas-de-bodegas-para-cosechar.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ProductoDeCultivoDto } from '../../dto/producto-de-cultivo.dto.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import type { ConsultasDeProductosDeCultivo } from '../../puertos/productos-de-cultivo.js';
import type { ConsultasCultivos } from '../../puertos/consultas-cultivos.js';
import type { ConsultasDeReferenciasDeSiembra } from '../../puertos/consultas-de-referencias-de-siembra.js';
import type { ConsultasDestinos } from '../../puertos/consultas-destinos.js';
import type { ConsultasRubros } from '../../puertos/consultas-rubros.js';
import type { SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';
import type { ConsultasTiposDeLabor } from '../../puertos/consultas-tipos-de-labor.js';
import type { ConsultasVariedades } from '../../puertos/consultas-variedades.js';
import type { CatalogoDeCerradosParaSubproductos } from './ciclos-cerrados-para-subproductos.js';

/** Qué listas pide quien llama: cada una exige el permiso de la ventana que la usa. */
export interface ListasDeCultivosPedidas {
  /** Quien ve o registra ciclos y plantaciones: localidades, cultivos y variedades, para filtrar y elegir. */
  siembras: boolean;
  /** Quien registra o corrige ciclos y plantaciones: además parcelas y destinos. */
  altaDeSiembras: boolean;
  /** Quien lleva el presupuesto de un ciclo: rubros y tipos de labor. */
  presupuesto: boolean;
  /** Quien ve o registra labores: localidades, ciclos abiertos y tipos de labor, sin pedir permisos de ciclos ni de catálogos. */
  labores: boolean;
  /** Quien asigna costos: localidades (la bolsa común), ciclos abiertos y rubros. */
  asignaciones: boolean;
  /** Quien registra cosechas o pérdidas: ciclos en curso y sus productos, sin saldos ni costos. */
  cosechas: boolean;
  /** Quien registra cosechas: además las bodegas de su alcance, para elegir dónde entra. */
  bodegasParaCosechar: boolean;
  /** Quien solo ve cosechas o pérdidas: las localidades para filtrar sus listas, sin ciclos ni productos. */
  revisarCosechas?: boolean;
}

export interface DependenciasDeCatalogosDeCultivos {
  unidadDeTrabajo: UnidadDeTrabajo;
  siembra: SiembraDeCatalogos;
  referencias: ConsultasDeReferenciasDeSiembra;
  cultivos: ConsultasCultivos;
  variedades: ConsultasVariedades;
  destinos: ConsultasDestinos;
  rubros: ConsultasRubros;
  tiposDeLabor: ConsultasTiposDeLabor;
  ciclos: ConsultasCiclos;
  productos: ConsultasDeProductosDeCultivo;
  bodegasParaCosechar: ConsultasDeBodegasParaCosechar;
  /** Los ciclos cerrados que aún reciben subproductos, según lo que la empresa eligió. */
  cerrados: CatalogoDeCerradosParaSubproductos;
}

/** De cada ciclo abierto, solo lo que hace falta para elegirlo al registrar una labor. */
function paraLabor(todos: CicloDto[]): CicloParaLaborDto[] {
  return todos.flatMap((c) =>
    c.estado === 'planificado' || c.estado === 'en_curso'
      ? [
          {
            id: c.id,
            codigo: c.codigo,
            nombre: c.nombre,
            localidadId: c.localidadId,
            estado: c.estado,
            parcelas: c.parcelas.map(({ parcelaId, parcelaCodigo, parcelaNombre, areaSembradaM2 }) => ({
              parcelaId,
              parcelaCodigo,
              parcelaNombre,
              areaSembradaM2,
            })),
          },
        ]
      : [],
  );
}

/**
 * Los productos del destino del ciclo (o sin destino), sin repetir artículo y sin precios ni costos. Si un artículo está
 * con el destino del ciclo y también sin destino, vale la fila del destino (con su merma); si no, la que no tiene destino.
 */
export function productosParaCosechar(productos: ProductoDeCultivoDto[], destinoId: string | null) {
  const aplicables = productos.filter((p) => p.destinoId === null || p.destinoId === destinoId);
  const delDestino = aplicables.filter((p) => p.destinoId !== null);
  const sinDestino = aplicables.filter((p) => p.destinoId === null);
  const vistos = new Set<string>();
  return [...delDestino, ...sinDestino]
    .filter((p) => !vistos.has(p.articuloId) && !!vistos.add(p.articuloId))
    .sort((a, b) => aplicables.indexOf(a) - aplicables.indexOf(b))
    .map(({ articuloId, articuloNombre, papel, mermaNormalPct }) => ({
      articuloId,
      articuloNombre,
      papel,
      mermaNormalPct,
    }));
}

/** Qué lista se entrega a quien pidió cada grupo: las labores comparten localidades, ciclos abiertos y tipos de labor. */
function listasQueSeEntregan({
  siembras,
  altaDeSiembras,
  presupuesto,
  labores,
  asignaciones,
  cosechas,
  bodegasParaCosechar,
  revisarCosechas,
}: ListasDeCultivosPedidas) {
  return {
    localidades: siembras || labores || asignaciones || !!revisarCosechas,
    parcelas: altaDeSiembras,
    ciclosParaLabor: labores || asignaciones || cosechas,
    productosDeCiclos: cosechas,
    bodegasParaCosechar,
    cultivos: siembras,
    variedades: siembras,
    destinos: altaDeSiembras,
    rubros: presupuesto || asignaciones,
    tiposDeLabor: presupuesto || labores,
  };
}

/** Las listas para elegir de Cultivos, con la seguridad por empresa y por localidad; lo no pedido va vacío. */
export class ObtenerCatalogosDeCultivos {
  constructor(private readonly dependencias: DependenciasDeCatalogosDeCultivos) {}

  ejecutar(operador: Operador, pedidas: ListasDeCultivosPedidas): Promise<CatalogosDeCultivosDto> {
    const d = this.dependencias;
    const lista = listasQueSeEntregan(pedidas);
    return d.unidadDeTrabajo.ejecutar(operador, async () => {
      await d.siembra.ejecutar(operador);
      const ciclos = lista.ciclosParaLabor ? await d.ciclos.listar({}) : [];
      return {
        ...(await this.deReferencias(lista)),
        ...(await this.deLosCiclos(ciclos, lista.productosDeCiclos)),
        ...(await this.deBodegas(operador, lista.bodegasParaCosechar)),
        ...(await this.deCerrados(operador, ciclos, lista.bodegasParaCosechar)),
      };
    });
  }

  /** Las listas de referencias (localidades, parcelas y catálogos) que quien llama puede ver. */
  private async deReferencias(lista: ReturnType<typeof listasQueSeEntregan>) {
    const d = this.dependencias;
    return {
      localidades: lista.localidades ? await d.referencias.localidades() : [],
      parcelas: lista.parcelas ? await d.referencias.parcelas() : [],
      cultivos: lista.cultivos ? await d.cultivos.listar() : [],
      variedades: lista.variedades ? await d.variedades.listarTodas() : [],
      ...(await this.deDestinos(lista.destinos)),
      rubros: lista.rubros ? await d.rubros.listar() : [],
      tiposDeLabor: lista.tiposDeLabor ? await d.tiposDeLabor.listar() : [],
    };
  }

  /** Los destinos y los cultivos con productos ligados a alguno: solo en ellos se muestra el campo «Destino». */
  private async deDestinos(pedidos: boolean) {
    const { destinos, productos } = this.dependencias;
    return {
      destinos: pedidos ? await destinos.listar() : [],
      cultivosConDestino: pedidos ? await productos.cultivosConDestino() : [],
    };
  }

  /** Las bodegas de su alcance y dónde guardó antes cada producto, solo para quien cosecha. */
  private async deBodegas(operador: Operador, pedidas: boolean) {
    const { bodegasParaCosechar: consultas } = this.dependencias;
    return {
      bodegasParaCosechar: pedidas ? await consultas.bodegas() : [],
      ultimasBodegasDeCosecha: pedidas ? await consultas.ultimasDelUsuario(operador.usuarioId) : [],
    };
  }

  /** Los ciclos cerrados que aún reciben subproductos, solo para quien registra cosechas (no para quien anota pérdidas). */
  private async deCerrados(operador: Operador, ciclos: CicloDto[], pedidos: boolean) {
    const vacio = { ciclosCerradosParaSubproductos: [], productosDeCiclosCerrados: [] };
    return pedidos ? await this.dependencias.cerrados.obtener(operador, ciclos) : vacio;
  }

  /** Los ciclos abiertos para elegir y, si se piden, los productos de cada uno. */
  private async deLosCiclos(abiertos: CicloDto[], conProductos: boolean) {
    return {
      ciclosParaLabor: paraLabor(abiertos),
      productosDeCiclos: conProductos ? await this.productosDeCiclos(abiertos) : [],
    };
  }

  /** Los productos de cada ciclo en curso; se piden una vez por cultivo. */
  private async productosDeCiclos(ciclos: CicloDto[]): Promise<ProductosDeCicloDto[]> {
    const enCurso = ciclos.filter(({ estado }) => estado === 'en_curso');
    const porCultivo = new Map<string, Awaited<ReturnType<ConsultasDeProductosDeCultivo['listar']>>>();
    for (const { cultivoId } of enCurso)
      if (!porCultivo.has(cultivoId)) porCultivo.set(cultivoId, await this.dependencias.productos.listar(cultivoId));
    return enCurso.map(({ id, cultivoId, destinoId }) => ({
      cicloId: id,
      productos: productosParaCosechar(porCultivo.get(cultivoId) ?? [], destinoId),
    }));
  }
}
