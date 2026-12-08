import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export class ObtenerVenta extends CasoDeUsoConFuncion<string, VentaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: { guardia: GuardiaDeFunciones; consultas: ConsultasDeVentas }) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve (cada caja ve sus ventas; en la directa, cada quien las suyas). */
  protected async correr(operador: Operador, ventaId: string): Promise<VentaDto> {
    return this.dependencias.consultas.obtener(ventaId);
  }
}
