import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';

export class ObtenerVenta {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeVentas }) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve (cada caja ve sus ventas; en la directa, cada quien las suyas). */
  ejecutar(operador: Operador, ventaId: string): Promise<VentaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.consultas.obtener(ventaId));
  }
}
