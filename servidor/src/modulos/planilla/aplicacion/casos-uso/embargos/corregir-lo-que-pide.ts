import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { documentoValido } from '../../../dominio/embargos/documento-de-respaldo.js';
import { loQuePideCorregido, type LoQuePide } from '../../../dominio/embargos/correccion-de-lo-que-pide.js';
import { CambioDeLaOrdenInvalido } from '../../../dominio/embargos/errores-de-embargo.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { admiteCorreccion } from './aplicar-autorizacion.js';
import { cambiarLaOrden, motivoDelCambio, ordenPorCambiar } from './cambio-de-la-orden.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Datos = {
  descuentoId: string;
  solicitud: LoQuePide & { documentoDeRespaldo: string; motivo: string };
  vista: VistaDeDescuentos;
};

const guardado = ({ forma, cuota, porcentaje, montoTotal }: DescuentoDto) => ({
  forma,
  cuota,
  porcentaje,
  monto_total: montoTotal,
});

/** En la liquidación, «lo que falta del mes» solo existe con un tope por mes. @throws CambioDeLaOrdenInvalido */
function exigirFormaQueAdmite({ enLaLiquidacion }: DescuentoDto, forma: LoQuePide['forma']): void {
  if (enLaLiquidacion === 'lo_que_falta_del_mes' && forma !== 'monto_mensual') {
    throw new CambioDeLaOrdenInvalido('En la liquidación esta orden pide lo que falta del mes: es un tope por mes.');
  }
}

export class CorregirLoQuePide {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Corrige la cuota, el porcentaje o el total de una orden que una planilla ya aplicó, porque el oficio siempre lo dijo
   * así: lo autoriza otra persona con el documento a la vista y mientras tanto rige lo de antes.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, CambioDeLaOrdenInvalido o SolicitudYaPendiente.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoDelCambio(datos.solicitud.motivo);
    const documentoDeRespaldo = documentoValido(datos.solicitud.documentoDeRespaldo);
    const nuevo = loQuePideCorregido(datos.solicitud);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { ubicacion, antes } = await ordenPorCambiar(this.dependencias, datos.descuentoId);
      await this.exigirAplicada(antes);
      exigirFormaQueAdmite(antes, nuevo.forma);
      const anterior = guardado(antes);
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
