import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RazaDto } from '../../dto/raza.dto.js';
import type { DependenciasDeRazas } from './dependencias-de-razas.js';
import { SembrarRazas } from './sembrar-razas.js';

type Necesarias = Pick<DependenciasDeRazas, 'unidadDeTrabajo' | 'consultas' | 'repositorio' | 'configuracion'>;

/** Las razas de la empresa, ordenadas por nombre; si aún no tiene ninguna, primero se le siembra la lista sugerida. */
export class ListarRazas {
  private readonly sembrar: SembrarRazas;

  constructor(private readonly dependencias: Necesarias) {
    this.sembrar = new SembrarRazas(dependencias.repositorio, dependencias.configuracion);
  }

  ejecutar(operador: Operador): Promise<RazaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.sembrar.ejecutar(operador);
      return consultas.listar();
    });
  }
}
