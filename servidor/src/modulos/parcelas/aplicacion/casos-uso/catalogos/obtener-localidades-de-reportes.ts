import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { OpcionDeCatalogoDto } from '../../dto/catalogos.dto.js';
import type { ConsultasDeCatalogos } from '../../puertos/consultas-de-catalogos.js';

/** Las localidades que el operador ve, para filtrar los reportes sin pedirle poder crear o editar parcelas. */
export class ObtenerLocalidadesDeReportes {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeCatalogos }) {}

  ejecutar(operador: Operador): Promise<{ localidades: OpcionDeCatalogoDto[] }> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({ localidades: await consultas.localidades() }));
  }
}
