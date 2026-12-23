import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  DepositoPorRegistrar,
  OrdenesAlBanco,
  RetencionesDelLibro,
  RetencionPorInformar,
} from '../aplicacion/puertos/puertos-de-cobros.js';
import type { ReglaDeRetencionRecibida } from '../../core/contratos/libro-de-ventas.contratos.js';
import {
  BancosNoDisponible,
  LibroDeVentasNecesarioParaAnular,
  LibroDeVentasNecesarioParaRetener,
} from '../dominio/cobros/errores-de-cobros.js';

const MODULO_DE_ORIGEN = 'cuentas-por-cobrar';

/** La orden a Bancos va por el mediador: este módulo no importa nada del otro. */
export class OrdenesAlBancoEnMediador implements OrdenesAlBanco {
  async registrarDeposito(operador: Operador, deposito: DepositoPorRegistrar): Promise<{ movimientoId: string }> {
    try {
      const { movimientoId } = await mediador.enviar(operador, 'bancos.registrar_nota_de_origen', {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: deposito.cobroId },
        cuentaBancariaId: deposito.cuentaBancariaId,
        tipo: 'credito',
        fecha: deposito.fecha,
        montoCentavos: deposito.montoCentavos,
        beneficiario: deposito.beneficiario,
        conceptos: [{ claveDeSistema: 'cobro_a_cliente', montoCentavos: deposito.montoCentavos }],
        ...(deposito.referencia !== null && { referencia: deposito.referencia }),
      });
      return { movimientoId };
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new BancosNoDisponible();
      throw error;
    }
  }
}

/** Sin el módulo Libro de ventas no hay retenciones: se dice así, no como un fallo del mediador. */
async function conLibroDeVentas<Respuesta>(
  orden: () => Promise<Respuesta>,
  Rechazo: new () => Error = LibroDeVentasNecesarioParaRetener,
): Promise<Respuesta> {
  try {
    return await orden();
  } catch (error) {
    if (error instanceof ModuloNoDisponible) throw new Rechazo();
    throw error;
  }
}

/** Las órdenes a Libro de ventas para las retenciones del cliente, por el mediador. */
export class RetencionesDelLibroEnMediador implements RetencionesDelLibro {
  delCliente(operador: Operador, clienteId: string) {
    return conLibroDeVentas(() =>
      mediador.enviar(operador, 'libro-de-ventas.retenciones_del_cliente', { clienteId, documentoIds: [] }),
    );
  }

  async informar(
    operador: Operador,
    { motivo, ...retencion }: RetencionPorInformar,
  ): Promise<{ retencionId: string; avisos: string[] }> {
    const { documentoId, referenciaDeSaldoInicial, fecha, clienteId, regla, baseCentavos, montoCentavos } = retencion;
    return conLibroDeVentas(() =>
      mediador.enviar(operador, 'libro-de-ventas.registrar_retencion_recibida', {
        ...(documentoId !== undefined && { documentoId }),
        ...(referenciaDeSaldoInicial !== undefined && { referenciaDeSaldoInicial }),
        ...(fecha !== undefined && { fecha }),
        ...(motivo !== undefined && { motivo }),
        clienteId,
        regla,
        baseCentavos,
        montoCentavos,
      }),
    );
  }

  async reglasDe(operador: Operador, retencionIds: readonly string[]) {
    if (retencionIds.length === 0) return new Map<string, ReglaDeRetencionRecibida>();
    const reglas = await conLibroDeVentas(() =>
      mediador.enviar(operador, 'libro-de-ventas.reglas_de_retenciones', { retencionIds: [...retencionIds] }),
    );
    return new Map(reglas.map(({ retencionId, regla }) => [retencionId, regla]));
  }

  marcarDescontada(
    operador: Operador,
    { retencionId, cobroId, fecha }: { retencionId: string; cobroId: string | null; fecha: string | null },
  ) {
    // Sin cobro es la anulación la que devuelve la retención.
    return conLibroDeVentas(
      () => mediador.enviar(operador, 'libro-de-ventas.marcar_retencion_descontada', { retencionId, cobroId, fecha }),
      cobroId === null ? LibroDeVentasNecesarioParaAnular : LibroDeVentasNecesarioParaRetener,
    );
  }
}
