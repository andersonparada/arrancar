import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CatalogosDeCultivosDto, CicloParaLaborDto } from '../../dto/catalogos.dto.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import type { ConsultasCultivos } from '../../puertos/consultas-cultivos.js';
import type { ConsultasDeReferenciasDeSiembra } from '../../puertos/consultas-de-referencias-de-siembra.js';
import type { ConsultasDestinos } from '../../puertos/consultas-destinos.js';
import type { ConsultasRubros } from '../../puertos/consultas-rubros.js';
import type { SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';
import type { ConsultasTiposDeLabor } from '../../puertos/consultas-tipos-de-labor.js';
import type { ConsultasVariedades } from '../../puertos/consultas-variedades.js';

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
            parcelas: c.parcelas.map(({ parcelaId, parcelaCodigo, parcelaNombre }) => ({
              parcelaId,
              parcelaCodigo,
              parcelaNombre,
            })),
          },
        ]
      : [],
  );
}

/** Qué lista se entrega a quien pidió cada grupo: las labores comparten localidades, ciclos abiertos y tipos de labor. */
function listasQueSeEntregan({
  siembras,
  altaDeSiembras,
  presupuesto,
  labores,
  asignaciones,
}: ListasDeCultivosPedidas) {
  return {
    localidades: siembras || labores || asignaciones,
    parcelas: altaDeSiembras,
    ciclosParaLabor: labores || asignaciones,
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
      return {
        localidades: lista.localidades ? await d.referencias.localidades() : [],
        parcelas: lista.parcelas ? await d.referencias.parcelas() : [],
        cultivos: lista.cultivos ? await d.cultivos.listar() : [],
        variedades: lista.variedades ? await d.variedades.listarTodas() : [],
        destinos: lista.destinos ? await d.destinos.listar() : [],
        rubros: lista.rubros ? await d.rubros.listar() : [],
        tiposDeLabor: lista.tiposDeLabor ? await d.tiposDeLabor.listar() : [],
        ciclosParaLabor: await this.ciclosAbiertos(lista.ciclosParaLabor),
      };
    });
  }

  private async ciclosAbiertos(pedidos: boolean): Promise<CicloParaLaborDto[]> {
    return pedidos ? paraLabor(await this.dependencias.ciclos.listar({})) : [];
  }
}
