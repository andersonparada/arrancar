import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ControlesDeVentas } from '../../../dominio/controles-de-ventas.js';
import type { DependenciasDeControles } from './dependencias-de-controles.js';

export class ObtenerControles {
  constructor(private readonly dependencias: Pick<DependenciasDeControles, 'unidadDeTrabajo' | 'configuracion'>) {}

  ejecutar(operador: Operador): Promise<ControlesDeVentas> {
    const { unidadDeTrabajo, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => configuracion.de(operador));
  }
}
