import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ControlesDeVentas } from '../../../dominio/controles-de-ventas.js';
import type { DependenciasDeControles } from '../../apoyo/controles/dependencias-de-controles.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerControles extends CasoDeUsoConFuncion<void, ControlesDeVentas> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeControles, 'guardia' | 'configuracion'>) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<ControlesDeVentas> {
    const { configuracion } = this.dependencias;
    return configuracion.de(operador);
  }
}
