import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CatalogosDeCultivosDto } from '../../dto/catalogos.dto.js';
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
}

/** Las listas para elegir de Cultivos, con la seguridad por empresa y por localidad; lo no pedido va vacío. */
export class ObtenerCatalogosDeCultivos {
  constructor(private readonly dependencias: DependenciasDeCatalogosDeCultivos) {}

  ejecutar(operador: Operador, pedidas: ListasDeCultivosPedidas): Promise<CatalogosDeCultivosDto> {
    const d = this.dependencias;
    const { siembras, altaDeSiembras, presupuesto } = pedidas;
    return d.unidadDeTrabajo.ejecutar(operador, async () => {
      await d.siembra.ejecutar(operador);
      return {
        localidades: siembras ? await d.referencias.localidades() : [],
        parcelas: altaDeSiembras ? await d.referencias.parcelas() : [],
        cultivos: siembras ? await d.cultivos.listar() : [],
        variedades: siembras ? await d.variedades.listarTodas() : [],
        destinos: altaDeSiembras ? await d.destinos.listar() : [],
        rubros: presupuesto ? await d.rubros.listar() : [],
        tiposDeLabor: presupuesto ? await d.tiposDeLabor.listar() : [],
      };
    });
  }
}
