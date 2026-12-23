import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PendienteSinCartera, SinAclararDeCartera } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { NoPuedeEntrarALaCartera, SinSaldoSinCartera } from '../../../dominio/liquidacion/errores-de-liquidacion.js';
import { resumirSinAclarar, type DocumentoPorRevisar } from '../../../dominio/liquidacion/sin-aclarar.js';
import type { LectorDeConfiguracionDeVentas } from '../../puertos/puertos-de-documentos.js';
import type { RepositorioSinCartera } from '../../puertos/puertos-sin-cartera.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  sinCartera: RepositorioSinCartera;
}

/** La bandeja «Por cobrar sin cartera»: pregunta qué hay fuera de la cartera. */
export class ConsultarPendientesSinCartera {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<PendienteSinCartera[]> {
    const { unidadDeTrabajo, sinCartera } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => sinCartera.pendientes());
  }
}

/** Lo que falta aclarar antes de saber si se debe: la bandeja no lo trae (`libro-de-ventas.sin_aclarar`). */
export class ConsultarSinAclarar {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      documentosPorRevisar: () => Promise<DocumentoPorRevisar[]>;
      configuracion: LectorDeConfiguracionDeVentas;
    },
  ) {}

  ejecutar(operador: Operador): Promise<SinAclararDeCartera> {
    const { unidadDeTrabajo, documentosPorRevisar, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { consumidorFinal } = await configuracion.paraEmpresa(operador);
      return resumirSinAclarar(await documentosPorRevisar(), {
        consumidorFinalALaCartera: consumidorFinal !== 'sin_cartera',
      });
    });
  }
}

/**
 * Atiende `libro-de-ventas.dar_baja_sin_cartera` dentro de la transacción de la cartera (§24.10-L1): con el documento
 * bloqueado vuelve a calcular el saldo (dos ingresos a la vez no lo duplican), escribe la baja por ese saldo y deja el
 * documento con destino en la cartera. Devuelve lo dado de baja.
 */
export class DarBajaSinCartera {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws SinSaldoSinCartera, NoPuedeEntrarALaCartera */
  ejecutar(
    operador: Operador,
    pedido: OrdenesEntreModulos['libro-de-ventas.dar_baja_sin_cartera']['datos'],
  ): Promise<PendienteSinCartera> {
    const { unidadDeTrabajo, sinCartera } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await sinCartera.bloquear(pedido.documentoId);
      const pendientes = await sinCartera.pendientes(pedido.documentoId);
      const pendiente = pendientes.find(({ clase }) => clase === pedido.clase);
      if (!pendiente) throw new SinSaldoSinCartera();
      if (pendiente.impedimento) throw new NoPuedeEntrarALaCartera(pendiente.impedimento);
      await sinCartera.darDeBaja({ ...pedido, montoCentavos: pendiente.saldoCentavos });
      return pendiente;
    });
  }
}
