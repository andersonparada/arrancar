import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormaDeVentaDto } from '../../dto/forma-de-venta.dto.js';
import type { DependenciasDeFormas } from '../../apoyo/formas/dependencias-de-formas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeFormas, 'guardia' | 'consultas'>;

export class ObtenerForma extends CasoDeUsoConFuncion<string, FormaDeVentaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected async correr(operador: Operador, formaId: string): Promise<FormaDeVentaDto> {
    const { consultas } = this.dependencias;
    return consultas.obtener(formaId);
  }
}
