import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  ReglaDeRetencionRecibida,
  RetencionDelClienteParaDestino,
} from '../../../../core/contratos/libro-de-ventas.contratos.js';
import {
  RetencionAnulada,
  RetencionAplicada,
  RetencionInvalida,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import { periodoQueBloquea } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import type { RegistrarRetencionInformada } from './registrar-retencion-informada.js';
import { retencionBloqueada, type DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

/** Lo que la cartera pide en `registrar_retencion_recibida`. */
export interface PedidoDeRetencionRecibida {
  documentoId?: string;
  referenciaDeSaldoInicial?: string;
  fecha?: string;
  clienteId: string;
  regla: ReglaDeRetencionRecibida;
  baseCentavos: number;
  montoCentavos: number;
  motivo?: string;
}

/** La orden `registrar_retencion_recibida`: la cartera informa lo que el cliente descontó; corre en la transacción de quien la manda. */
export class RegistrarRetencionRecibidaPorOrden {
  constructor(private readonly registrar: RegistrarRetencionInformada) {}

  async ejecutar(
    operador: Operador,
    pedido: PedidoDeRetencionRecibida,
  ): Promise<{ retencionId: string; avisos: string[] }> {
    const { resultado, avisos } = await this.registrar.ejecutar(operador, {
      documentoId: pedido.documentoId ?? null,
      clienteId: pedido.clienteId,
      referenciaDeSaldoInicial: pedido.referenciaDeSaldoInicial ?? null,
      fecha: pedido.fecha ?? null,
      regla: pedido.regla,
      base: deCentavos(pedido.baseCentavos),
      monto: deCentavos(pedido.montoCentavos),
      motivo: pedido.motivo ?? null,
    });
    return { retencionId: resultado.id, avisos };
  }
}

/** @throws RetencionInvalida si llega el cobro sin la fecha o la fecha sin el cobro. */
function descuentoDe({ cobroId, fecha }: { cobroId: string | null; fecha: string | null }) {
  if ((cobroId === null) !== (fecha === null)) {
    throw new RetencionInvalida('El cobro y la fecha del descuento van juntos.');
  }
  return cobroId && fecha ? { cobroId, fecha } : null;
}

/**
 * La cartera marca la retención como descontada en un cobro (con `cobroId` y `fecha`) o la devuelve a pendiente
 * (`null` en los dos). Es la orden `marcar_retencion_descontada`.
 */
export class MarcarRetencionDescontada {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado, RetencionAnulada, RetencionAplicada (ya la descontó otro cobro), RetencionInvalida. */
  ejecutar(
    operador: Operador,
    pedido: { retencionId: string; cobroId: string | null; fecha: string | null },
  ): Promise<{ mesDeclarado: boolean }> {
    const { unidadDeTrabajo, retenciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = descuentoDe(pedido);
      const retencion = await retencionBloqueada(retenciones, pedido.retencionId);
      if (descuento && retencion.estado === 'anulada') throw new RetencionAnulada();
      if (descuento && retencion.descontadaEn !== null) throw new RetencionAplicada();
      await retenciones.marcarDescontada(retencion.id, descuento);
      return { mesDeclarado: descuento === null && (await this.mesDeclarado(operador, retencion)) };
    });
  }

  private async mesDeclarado(operador: Operador, retencion: RetencionRecibida): Promise<boolean> {
    const fechaDeInicio = await this.dependencias.datosDeLaEmpresa.fechaDeInicio(operador);
    const periodo = periodoQueBloquea(retencion, fechaDeInicio);
    return periodo !== null && (await this.dependencias.control.estadoDe(periodo, false)).bloquea;
  }
}

const paraLaCartera = (retencion: RetencionRecibida): RetencionDelClienteParaDestino => ({
  retencionId: retencion.id,
  documentoId: retencion.documentoId,
  referenciaDeSaldoInicial: retencion.referenciaDeSaldoInicial,
  regla: retencion.regla,
  impuesto: retencion.impuesto,
  montoCentavos: retencion.monto,
  constanciaId: retencion.constanciaId,
  periodoDeAplicacion: retencion.periodoDeAplicacion,
});

/** La orden `retenciones_del_cliente`: las vigentes y sin descontar de un cliente, con constancia o sin ella. */
export class RetencionesDelCliente {
  constructor(private readonly dependencias: Pick<DependenciasDeRetenciones, 'unidadDeTrabajo' | 'retenciones'>) {}

  ejecutar(
    operador: Operador,
    pedido: { clienteId: string; documentoIds: string[] },
  ): Promise<RetencionDelClienteParaDestino[]> {
    const { unidadDeTrabajo, retenciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await retenciones.vigentesDelCliente(pedido.clienteId, pedido.documentoIds)).map(paraLaCartera),
    );
  }
}

/** La orden `reglas_de_retenciones`: la clase de las que siguen vigentes, para no registrar dos iguales. */
export class ReglasDeRetenciones {
  constructor(private readonly dependencias: Pick<DependenciasDeRetenciones, 'unidadDeTrabajo' | 'retenciones'>) {}

  ejecutar(
    operador: Operador,
    { retencionIds }: { retencionIds: string[] },
  ): Promise<Array<{ retencionId: string; regla: ReglaDeRetencionRecibida }>> {
    const { unidadDeTrabajo, retenciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await retenciones.buscarVarias(retencionIds, false))
        .filter(({ estado }) => estado === 'vigente')
        .map(({ id, regla }) => ({ retencionId: id, regla: regla as ReglaDeRetencionRecibida })),
    );
  }
}
