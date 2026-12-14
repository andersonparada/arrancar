import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { EntregaNoPosible } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirConstancia, exigirCustodio, exigirEntregable } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import {
  exigirMontosParaPagar,
  pagoParaModificar,
  RECURSO_DE_PAGOS,
  retiroParaModificar,
  type DependenciasDePagos,
} from '../pagos/dependencias-de-pagos.js';
import { fichaDelPago, fichaDelPagoPorId } from '../pagos/ficha-del-pago.js';
import type { ReciboEntregado } from '../pagos/pagar-sin-banco.js';

export interface SolicitudDeEntrega {
  /** Cada recibo entregado y si la persona firmó o puso huella (CT art. 27, D22-17). */
  entregas: ReciboEntregado[];
}

/**
 * Marca como entregado el efectivo de uno o varios recibos de un pago de retiro (`planilla.pagos.pagar`): solo lo hace el
 * custodio del retiro (S14) y cada entrega lleva la constancia de la persona, firma o huella. No se revierte sin anular el
 * pago (un disparador lo impide). Queda auditada como `entregar` con el pago como estaba.
 */
export class MarcarEntregado {
  constructor(private readonly dependencias: DependenciasDePagos) {}

  /**
   * @throws MontosSinPermiso, RecursoNoEncontrado, SoloElCustodioEntrega, EntregaNoPosible.
   */
  ejecutar(
    operador: Operador,
    datos: { pagoId: string; solicitud: SolicitudDeEntrega; vista: VistaDeMontos },
  ): Promise<PagoDto> {
    exigirMontosParaPagar(datos.vista);
    const { pagoId, solicitud, vista } = datos;
    const { unidadDeTrabajo, pagos, retiros, auditoria } = this.dependencias;
    const reciboIds = solicitud.entregas.map(({ reciboId }) => reciboId);
    if (new Set(reciboIds).size !== reciboIds.length) throw new EntregaNoPosible('Hay recibos repetidos.');
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagoParaModificar(pagos, pagoId);
      if (pago.retiroId === null) throw new EntregaNoPosible('Solo se marca la entrega en pagos hechos con un retiro.');
      exigirCustodio(await retiroParaModificar(retiros, pago.retiroId), operador.usuarioId);
      const antes = await fichaDelPago(this.dependencias, pago, { vista });
      for (const entrega of solicitud.entregas) {
        exigirEntregable(pago, entrega.reciboId);
        const constancia = exigirConstancia(entrega.constancia);
        await pagos.marcarEntrega(pagoId, { reciboId: entrega.reciboId, usuarioId: operador.usuarioId, constancia });
      }
      await auditoria.registrar({ recurso: RECURSO_DE_PAGOS, registroId: pagoId, accion: 'entregar', anterior: antes });
      return fichaDelPagoPorId(this.dependencias, pagoId, { vista });
    });
  }
}
