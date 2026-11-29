import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { IsrMensualDelPeriodo } from '../../../dominio/isr-mensual/clasificacion-del-isr.js';
import { IsrMensualNoAplica, IsrMensualYaPagado, PagoDeIsrNoEncontrado } from '../../errores-del-isr.js';
import type { FotoDelPagoDeIsr, PagoDeIsrMensual, RepositorioDePagosDeIsr } from '../../puertos/puertos-del-isr.js';
import { periodoDelLibro } from '../libro/armar-libro.js';
import { isrDelPeriodo, type DependenciasDelCalculoDelIsr } from './isr-del-periodo.js';

export const RECURSO_DE_PAGOS_DE_ISR = 'libro-de-ventas.pagos-de-isr-mensual';

interface Dependencias extends DependenciasDelCalculoDelIsr {
  unidadDeTrabajo: UnidadDeTrabajo;
  pagos: RepositorioDePagosDeIsr;
  reloj: Reloj;
  auditoria: Auditoria;
}

export interface SolicitudDeMarcaDePagado {
  periodo: string;
  pagadoEn?: string | undefined;
  numeroDeFormulario?: string | undefined;
}

export interface SolicitudDeAnulacionDelPago {
  periodo: string;
  motivo: string;
}

const fotoDelPago = (resultado: IsrMensualDelPeriodo): FotoDelPagoDeIsr => ({
  documentos: resultado.filas.map((f) => ({
    documentoId: f.documentoId,
    clasificacion: f.clasificacion,
    base: deCentavos(f.base),
  })),
  rentasTotales: deCentavos(resultado.rentasTotales),
  rentasConRetencion: deCentavos(resultado.rentasConRetencion),
  rentasDePagoDirecto: deCentavos(resultado.rentasDePagoDirecto),
  impuestoDelPagoDirecto: deCentavos(resultado.impuestoDelPagoDirecto),
});

/**
 * Marca el mes como pagado y guarda la clasificación de cada factura de ese momento: sin ella no se puede avisar de un
 * posible pago doble si después llega una retención (§7.6). Una sola marca vigente por mes.
 */
export class MarcarIsrMensualPagado {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws IsrMensualNoAplica, IsrMensualYaPagado */
  ejecutar(operador: Operador, solicitud: SolicitudDeMarcaDePagado): Promise<PagoDeIsrMensual> {
    const periodo = periodoDelLibro(solicitud.periodo);
    const { unidadDeTrabajo, pagos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (await pagos.vigenteDe(periodo, true)) throw new IsrMensualYaPagado();
      const calculado = await isrDelPeriodo(this.dependencias, operador, periodo);
      if (!calculado.aplica) throw new IsrMensualNoAplica();
      return pagos.agregar(operador.empresaId, {
        periodo,
        pagadoEn: solicitud.pagadoEn ?? (await reloj.hoy(operador)),
        numeroDeFormulario: solicitud.numeroDeFormulario ?? null,
        foto: fotoDelPago(calculado.resultado),
      });
    });
  }
}

/** Anula la marca de pagado de un mes (por error): queda en la auditoría con la marca como estaba. */
export class AnularPagoDeIsrMensual {
  constructor(private readonly dependencias: Pick<Dependencias, 'unidadDeTrabajo' | 'pagos' | 'auditoria'>) {}

  /** @throws PagoDeIsrNoEncontrado */
  ejecutar(operador: Operador, solicitud: SolicitudDeAnulacionDelPago): Promise<void> {
    const { unidadDeTrabajo, pagos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagos.vigenteDe(periodoDelLibro(solicitud.periodo), true);
      if (!pago) throw new PagoDeIsrNoEncontrado();
      await auditoria.registrar({
        recurso: RECURSO_DE_PAGOS_DE_ISR,
        registroId: pago.id,
        accion: 'anular',
        anterior: pago,
        motivo: solicitud.motivo,
      });
      await pagos.anular(pago.id, { anuladoPor: operador.usuarioId, motivo: solicitud.motivo });
    });
  }
}
