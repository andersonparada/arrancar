import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { columnasDeLaOrden, receptorEsperado } from '../../../dominio/embargos/columnas-de-la-orden.js';
import type { SolicitudDeOficio } from '../../../dominio/embargos/datos-de-orden.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { validarAlimentosAtrasados } from '../../../dominio/reglas-de-descuento.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { descuentoExistente } from '../descuentos/dependencias-de-descuentos.js';
import { oficioDelEmbargo } from '../descuentos/oficio-del-embargo.js';
import { cambiarLaOrden, ordenPorCambiar } from './cambio-de-la-orden.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

/** Todo lo del oficio, como debe quedar, con desde cuándo se deben los atrasos si los trae. */
export interface SolicitudDeCompletar extends SolicitudDeOficio {
  alimentosAtrasadosDesde?: string | null | undefined;
  motivo?: string | null | undefined;
}

type Datos = { descuentoId: string; solicitud: SolicitudDeCompletar; vista: VistaDeDescuentos };

const comoSolicitud = ({ trabajadorId, clase, forma, fechaDeInicio, cuota, porcentaje }: DescuentoDto) => ({
  trabajadorId,
  clase,
  forma,
  fechaDeInicio,
  cuota,
  porcentaje,
});

export class CompletarDatosDelOficio {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Completa o corrige los datos del oficio, también en una orden aplicada. El número, la fecha, la hora y quién lo
   * recibió se guardan ya y no cambian el orden ni liberan nada. Los datos de los alimentos, habiendo dinero común o de
   * otro embargo sin entregar, y la entrega de una orden aplicada quedan por autorizar.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, DescuentoInvalido, OficioConNuevoTotal,
   *   CambioDeLaOrdenInvalido o SolicitudYaPendiente.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { ubicacion, antes } = await ordenPorCambiar(this.dependencias, datos.descuentoId);
      const cambio = await this.columnas(antes, datos.solicitud);
      const motivo = motivoValido(datos.solicitud.motivo ?? '') ?? 'Datos del oficio de un embargo';
      const pedido = { ubicacion, antes, ...cambio, motivo, operador, vista: datos.vista };
      return cambiarLaOrden(this.dependencias, pedido);
    });
  }

  /** Lo guardado y lo pedido, con los nombres de la base; el oficio se revisa como al registrar. */
  private async columnas(antes: DescuentoDto, solicitud: SolicitudDeCompletar) {
    const { descuentos, ordenes } = this.dependencias;
    const alimentosAtrasadosDesde = solicitud.alimentosAtrasadosDesde ?? null;
    // Solo en memoria: el oficio se valida contra la fecha de atrasos que se pide.
    const descuento = await descuentoExistente(descuentos, antes.id);
    descuento.conservar({ alimentosAtrasadosDesde });
    validarAlimentosAtrasados(descuento.instantanea());
    const completa = { ...comoSolicitud(antes), ...solicitud, expediente: antes.expediente };
    const oficio = (await oficioDelEmbargo(ordenes, { descuento, solicitud: completa, antes }))!;
    const guardada = antes.orden ?? null;
    const beneficiario = await ordenes.nombreDelBeneficiario(antes.id);
    const receptorOrdenado = receptorEsperado(oficio, guardada, beneficiario);
    return {
      anterior: { ...columnasDeLaOrden(guardada), alimentos_atrasados_desde: antes.alimentosAtrasadosDesde },
      nuevo: {
        ...columnasDeLaOrden({ ...oficio, receptorOrdenado }),
        alimentos_atrasados_desde: alimentosAtrasadosDesde,
      },
    };
  }
}
