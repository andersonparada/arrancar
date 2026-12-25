import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PagoDeRetencionInvalido } from '../../../dominio/embargos/errores-de-pago-de-retencion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PagoDeRetencionDto } from '../../dto/pago-de-retencion.dto.js';
import { aPagoDeRetencionDto } from './a-dto-de-pago-de-retencion.js';
import {
  RECURSO_DE_PAGOS_DE_RETENCIONES,
  exigirPagoCompleto,
  pagoVisible,
  type DependenciasDeRetenciones,
} from './dependencias-de-retenciones.js';

interface Datos {
  pagoId: string;
  comprobante: { numero: string; fecha: string };
  vista: VistaDeDescuentos;
}

/** Anota el recibo o el comprobante que dejó quien recibió el dinero; se puede corregir mientras el pago siga vigente. */
export class AnotarComprobante {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado, PagoFueraDeAlcance o PagoDeRetencionInvalido */
  ejecutar(operador: Operador, { pagoId, comprobante, vista }: Datos): Promise<PagoDeRetencionDto> {
    const { unidadDeTrabajo, pagos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await pagoVisible(pagos, { id: pagoId, vista });
      exigirPagoCompleto(anterior);
      if (anterior.estado === 'anulado') throw new PagoDeRetencionInvalido('El pago está anulado.');
      await pagos.anotarComprobante(pagoId, comprobante);
      await auditoria.registrar({
        recurso: RECURSO_DE_PAGOS_DE_RETENCIONES,
        registroId: pagoId,
        accion: 'corregir',
        anterior: aPagoDeRetencionDto(anterior, { vista }),
      });
      return aPagoDeRetencionDto(await pagoVisible(pagos, { id: pagoId, vista }), { vista });
    });
  }
}
