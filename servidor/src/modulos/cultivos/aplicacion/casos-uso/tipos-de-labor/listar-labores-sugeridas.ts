import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LISTAS_DE_LABORES } from '../../../dominio/labores-sugeridas.js';
import { revisarLabores } from '../../../dominio/revision-de-labores-sugeridas.js';
import type { ListaDeLaboresDto } from '../../dto/labores-sugeridas.dto.js';
import { catalogoDeLabores, type DependenciasDeLaboresSugeridas } from './catalogo-para-labores-sugeridas.js';

/** Las listas de labores por cultivo, comparadas con lo que la empresa ya tiene. */
export class ListarLaboresSugeridas {
  constructor(private readonly dependencias: DependenciasDeLaboresSugeridas) {}

  ejecutar(operador: Operador): Promise<ListaDeLaboresDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const catalogo = await catalogoDeLabores(this.dependencias, operador);
      return LISTAS_DE_LABORES.map(({ clave, nombre, labores }) => ({
        clave,
        nombre,
        labores: revisarLabores(labores, catalogo),
      }));
    });
  }
}
