import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DevolucionDeVentaDto } from '../../dto/devolucion-de-venta.dto.js';
import type { RepositorioDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  devolucionesDeVenta: Pick<RepositorioDeDevolucionesDeVenta, 'buscar' | 'deLaVenta'>;
}

export class ListarDevolucionesDeVenta extends CasoDeUsoConFuncion<string, DevolucionDeVentaDto[]> {
  readonly requisito = exento('Solo lee las devoluciones de una venta');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected correr(_operador: Operador, ventaId: string): Promise<DevolucionDeVentaDto[]> {
    return this.dependencias.devolucionesDeVenta.deLaVenta(ventaId);
  }
}

export class ObtenerDevolucionDeVenta extends CasoDeUsoConFuncion<string, DevolucionDeVentaDto> {
  readonly requisito = exento('Solo lee una devolución');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no se ve su caja. */
  protected async correr(_operador: Operador, devolucionId: string): Promise<DevolucionDeVentaDto> {
    const devolucion = await this.dependencias.devolucionesDeVenta.buscar(devolucionId);
    if (!devolucion) throw new RecursoNoEncontrado('La devolución');
    return devolucion;
  }
}
