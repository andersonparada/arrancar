import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PagoDeRetencionDto } from '../../dto/pago-de-retencion.dto.js';
import { aPagoDeRetencionDto } from './a-dto-de-pago-de-retencion.js';
import { pagoVisible, type DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

export class ObtenerPagoDeRetencion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado si no existe, no se ve o es de un embargo y no puede verlos. */
  ejecutar(operador: Operador, datos: { pagoId: string; vista: VistaDeDescuentos }): Promise<PagoDeRetencionDto> {
    const { unidadDeTrabajo, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagoVisible(pagos, { id: datos.pagoId, vista: datos.vista });
      return aPagoDeRetencionDto(pago, { vista: datos.vista });
    });
  }
}
