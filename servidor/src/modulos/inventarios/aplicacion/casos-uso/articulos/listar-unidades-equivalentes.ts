import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { tieneFactorALaReferencia } from '../../../dominio/magnitudes.js';
import type { UnidadEquivalenteDto } from '../../dto/unidad-equivalente.dto.js';
import type { CatalogosDelKardex } from '../../puertos/catalogos-del-kardex.js';
import { articuloExistente, type DependenciasDeArticulos } from './dependencias-de-articulos.js';

export interface ConsultaDeUnidades {
  listar(): Promise<readonly (UnidadEquivalenteDto & { factorALaReferencia: string | null; activo: boolean })[]>;
}

export class ListarUnidadesEquivalentes {
  constructor(
    private readonly dependencias: DependenciasDeArticulos & {
      unidades: ConsultaDeUnidades;
      catalogos: Pick<CatalogosDelKardex, 'unidades'>;
    },
  ) {}

  /**
   * Las unidades en que se puede escribir una cantidad del artículo sin configurar conversiones: las activas de la
   * misma magnitud que su unidad base (quintal para libras, litro para galones), sin la base.
   * @throws RecursoNoEncontrado si el artículo no existe o no es de la empresa.
   */
  ejecutar(operador: Operador, articuloId: string): Promise<UnidadEquivalenteDto[]> {
    const { unidadDeTrabajo, repositorio, unidades, catalogos } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      const { unidadBaseId } = (await articuloExistente(repositorio, articuloId)).instantanea();
      const [base] = await catalogos.unidades([unidadBaseId]);
      if (!base || !tieneFactorALaReferencia(base.magnitud)) return [];
      return (await unidades.listar())
        .filter((u) => u.activo && u.id !== base.id && u.magnitud === base.magnitud && u.factorALaReferencia !== null)
        .map(({ id, nombre, magnitud }) => ({ id, nombre, magnitud }));
    });
  }
}
