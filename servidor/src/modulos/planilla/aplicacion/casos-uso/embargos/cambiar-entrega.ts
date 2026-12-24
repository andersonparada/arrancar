import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { columnasDeLaOrden } from '../../../dominio/embargos/columnas-de-la-orden.js';
import type { EntregaOrdenada } from '../../../dominio/embargos/datos-de-orden.js';
import { validarEntrega } from '../../../dominio/embargos/datos-del-oficio.js';
import { CambioDeLaOrdenInvalido } from '../../../dominio/embargos/errores-de-embargo.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { cambiarLaOrden, motivoDelCambio, ordenPorCambiar } from './cambio-de-la-orden.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { resolucionDeLaOrden } from './resolucion-de-la-orden.js';

export interface SolicitudDeEntrega {
  entregaOrdenada: EntregaOrdenada;
  receptorOrdenado?: string | null | undefined;
  cuentaDeEntrega?: string | null | undefined;
  /** La que ordena el cambio, si la hay. */
  resolucionId?: string | null | undefined;
  motivo: string;
}

type Datos = { descuentoId: string; solicitud: SolicitudDeEntrega; vista: VistaDeDescuentos };

type Pedido = Datos & { operador: Operador; motivo: string; entrega: ReturnType<typeof validarEntrega> };

export class CambiarEntrega {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Cambia a quién se entrega lo retenido de una orden. Directo mientras ninguna planilla aprobada la aplicó; después
   * queda por autorizar y rige lo de antes. Con «al beneficiario» toma el nombre que el tercero tiene hoy.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, DescuentoInvalido, CambioDeLaOrdenInvalido o
   *   SolicitudYaPendiente.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoDelCambio(datos.solicitud.motivo);
    const entrega = validarEntrega(datos.solicitud);
    const pedido = { ...datos, operador, motivo, entrega };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cambiar(pedido));
  }

  private async cambiar({ operador, descuentoId, solicitud, vista, motivo, entrega }: Pedido) {
    const { resolucionId } = solicitud;
    const { ubicacion, antes } = await ordenPorCambiar(this.dependencias, descuentoId);
    if (antes.orden?.porCompletar) throw new CambioDeLaOrdenInvalido('Complete primero los datos del oficio.');
    if (resolucionId) await resolucionDeLaOrden(this.dependencias.resoluciones, { resolucionId, descuentoId });
    const receptor =
      entrega.entregaOrdenada === 'al_beneficiario'
        ? await this.dependencias.ordenes.nombreDelBeneficiario(descuentoId)
        : entrega.receptorOrdenado;
    const anterior = columnasDeLaOrden(antes.orden ?? null);
    const nuevo = {
      entrega_ordenada: entrega.entregaOrdenada,
      receptor_ordenado: receptor,
      cuenta_de_entrega: entrega.cuentaDeEntrega,
    };
    if (Object.entries(nuevo).every(([columna, valor]) => anterior[columna] === valor)) {
      throw new CambioDeLaOrdenInvalido('La orden ya dice eso: no hay nada que cambiar.');
    }
    const cambio = { ubicacion, antes, anterior, nuevo, motivo, resolucionId };
    return cambiarLaOrden(this.dependencias, { ...cambio, operador, vista });
  }
}
