import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PagoDeRetencionDto } from '../../dto/pago-de-retencion.dto.js';
import { aPagoDeRetencionDto } from './a-dto-de-pago-de-retencion.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

/** Los pagos de lo retenido: para anotar su comprobante, anularlos y verlos desde la ficha de la orden. */
export class ListarPagosDeRetenciones {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  ejecutar(
    operador: Operador,
    { descuentoId, vista }: { descuentoId: string | null; vista: VistaDeDescuentos },
  ): Promise<PagoDeRetencionDto[]> {
    const { unidadDeTrabajo, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const registrados = await pagos.listar({ descuentoId, conEmbargos: vista.verEmbargos });
      return registrados.map((pago) => aPagoDeRetencionDto(pago, { vista }));
    });
  }
}
