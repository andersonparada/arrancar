import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { documentoValido } from '../../../dominio/embargos/documento-de-respaldo.js';
import {
  conLaMedidaDelFiniquito,
  loQuePideCorregido,
  type LoQuePide,
} from '../../../dominio/embargos/correccion-de-lo-que-pide.js';
import { CambioDeLaOrdenInvalido } from '../../../dominio/embargos/errores-de-embargo.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { admiteCorreccion } from './aplicar-autorizacion.js';
import { cambiarLaOrden, motivoDelCambio, ordenPorCambiar } from './cambio-de-la-orden.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Datos = {
  descuentoId: string;
  solicitud: LoQuePide & { documentoDeRespaldo: string; motivo: string };
  vista: VistaDeDescuentos;
};

const guardado = ({ forma, cuota, porcentaje, montoTotal, ...orden }: DescuentoDto) => ({
  forma,
  cuota,
  porcentaje,
  monto_total: montoTotal,
  en_la_liquidacion: orden.enLaLiquidacion,
  monto_en_la_liquidacion: orden.montoEnLaLiquidacion,
  alcanza_indemnizacion: orden.alcanzaIndemnizacion,
});

const SIN_CAMBIOS = {
  codigo: 'sin_cambios',
  detalle: 'Lo que escribió es igual a lo que la orden ya tiene: no se pidió ningún cambio.',
};

const esIgual = (anterior: Record<string, unknown>, nuevo: Record<string, unknown>): boolean =>
  Object.keys(nuevo).every((columna) => anterior[columna] === nuevo[columna]);

export class CorregirLoQuePide {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Corrige la cuota, el porcentaje, el total o la medida del finiquito de una orden que una planilla ya aplicó, porque el
   * oficio siempre lo dijo así: lo autoriza otra persona con el documento a la vista y mientras tanto rige lo de antes.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, CambioDeLaOrdenInvalido, DatoInvalido o
   *   SolicitudYaPendiente.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoDelCambio(datos.solicitud.motivo);
    const documentoDeRespaldo = documentoValido(datos.solicitud.documentoDeRespaldo);
    const escrito = loQuePideCorregido(datos.solicitud);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { ubicacion, antes } = await ordenPorCambiar(this.dependencias, datos.descuentoId);
      await this.exigirAplicada(antes);
      const nuevo = conLaMedidaDelFiniquito(escrito, { pedido: datos.solicitud, vigente: antes });
      const anterior = guardado(antes);
      if (esIgual(anterior, nuevo)) {
        return { ...proyectarDescuento(antes, datos.vista), advertencias: [SIN_CAMBIOS] };
      }
      const cambio = { ubicacion, antes, anterior, nuevo, motivo, documentoDeRespaldo };
      return cambiarLaOrden(this.dependencias, { ...cambio, operador, vista: datos.vista });
    });
  }

  /** La que ninguna planilla aplicó se edita como siempre. */
  private async exigirAplicada(antes: DescuentoDto): Promise<void> {
    if (!(await this.dependencias.consultas.tieneAplicaciones(antes.id))) {
      throw new CambioDeLaOrdenInvalido('Ninguna planilla ha aplicado esta orden: edítela.');
    }
    if (!(await admiteCorreccion(this.dependencias, antes))) {
      throw new CambioDeLaOrdenInvalido('Solo se corrige una orden vigente o ya cubierta.');
    }
  }
}
