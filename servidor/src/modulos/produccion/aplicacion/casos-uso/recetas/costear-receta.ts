import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cantidadQueSale } from '../../../dominio/cantidades.js';
import { costoEsperado } from '../../../dominio/costo-esperado.js';
import type { RecetaDto, VersionDto } from '../../dto/receta.dto.js';
import type { InventarioParaRecetas } from '../../puertos/inventario-para-recetas.js';
import type { LectorDePoliticaDeProduccion, PoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';

export interface DependenciasDeCosteoDeRecetas {
  inventario: InventarioParaRecetas;
  politica: LectorDePoliticaDeProduccion;
}

/** El costo de una tanda con el ingrediente principal de cada renglón, al costo promedio de hoy. */
export class CosteadorDeRecetas {
  constructor(private readonly dependencias: DependenciasDeCosteoDeRecetas) {}

  async costear(operador: Operador, receta: RecetaDto): Promise<RecetaDto> {
    const politica = await this.dependencias.politica.paraEmpresa(operador);
    const versiones = await unoPorUno(receta.versiones, async (version) => ({
      ...version,
      costoEsperado: await this.deLaVersion(operador, version, politica),
    }));
    return { ...receta, versiones };
  }

  private async deLaVersion(operador: Operador, version: VersionDto, { incluirManoDeObra }: PoliticaDeProduccion) {
    const { rendimiento, manoDeObra = '0', gastosIndirectos = '0' } = version;
    const tanda = { preparada: rendimiento, rendimiento };
    const principales = version.renglones.flatMap(({ veces, articulos }) =>
      articulos
        .filter((articulo) => articulo.principal)
        .map(({ articuloId, unidadId, ...a }) => ({
          articuloId,
          unidadId,
          cantidad: cantidadQueSale({ ...a, veces }, tanda),
        })),
    );
    const medidos = principales.length ? await this.dependencias.inventario.medir(operador, principales, true) : [];
    return costoEsperado({
      ingredientes: medidos,
      manoDeObra: incluirManoDeObra ? manoDeObra : '0',
      gastosIndirectos: incluirManoDeObra ? gastosIndirectos : '0',
      rendimiento,
    });
  }
}
