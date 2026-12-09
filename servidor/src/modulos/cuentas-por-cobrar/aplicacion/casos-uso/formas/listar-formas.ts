import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormaDeVentaDto } from '../../dto/forma-de-venta.dto.js';
import type { DependenciasDeFormas } from '../../apoyo/formas/dependencias-de-formas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeFormas, 'guardia' | 'consultas'>;

/** Las formas de venta de la empresa, ordenadas por nombre. */
export class ListarFormas extends CasoDeUsoConFuncion<void, FormaDeVentaDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador): Promise<FormaDeVentaDto[]> {
    const { consultas } = this.dependencias;
    return consultas.listar();
  }
}
