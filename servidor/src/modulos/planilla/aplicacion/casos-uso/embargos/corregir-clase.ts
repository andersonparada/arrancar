import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { COLUMNAS_DE_LA_ORDEN } from '../../../dominio/embargos/columnas-de-la-orden.js';
import { documentoValido } from '../../../dominio/embargos/documento-de-respaldo.js';
import { CambioDeLaOrdenInvalido } from '../../../dominio/embargos/errores-de-embargo.js';
import { RecepcionDeCadena } from '../../../dominio/embargos/errores-de-continuacion.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { conceptoDelDescuento } from '../descuentos/dependencias-de-descuentos.js';
import { admiteCorreccion } from './aplicar-autorizacion.js';
import { cambiarLaOrden, motivoDelCambio, ordenPorCambiar } from './cambio-de-la-orden.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Datos = {
  descuentoId: string;
  solicitud: { documentoDeRespaldo: string; motivo: string };
  vista: VistaDeDescuentos;
};

const DEL_OFICIO = ['inicioSegunElOficio', 'rigeDesde', 'alcanzaLoRetenido', 'traeAtrasos', 'montoDeAtrasos'] as const;

/** Lo que la orden tiene hoy de las columnas que cambian con la clase. */
function guardado({ clase, conceptoId, alcanzaIndemnizacion, alimentosAtrasadosDesde, orden }: DescuentoDto) {
  const delOficio = DEL_OFICIO.map((campo) => [COLUMNAS_DE_LA_ORDEN[campo], orden?.[campo] ?? null]);
  return {
    clase,
    concepto_id: conceptoId,
    alcanza_indemnizacion: alcanzaIndemnizacion,
    alimentos_atrasados_desde: alimentosAtrasadosDesde,
    ...Object.fromEntries(delOficio),
  };
}

/** Un embargo común no lleva nada de lo que es propio de los alimentos. */
const comoComun = (conceptoId: string) => ({
  clase: 'embargo_comun',
  concepto_id: conceptoId,
  alcanza_indemnizacion: false,
  alimentos_atrasados_desde: null,
  inicio_segun_el_oficio: null,
  rige_desde: null,
  alcanza_lo_retenido: null,
  trae_atrasos: null,
  monto_de_atrasos: null,
});

export class CorregirClase {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Corrige una orden registrada como de alimentos que era un embargo común, entera: lo autoriza otra persona con el
   * documento a la vista. El cambio contrario todavía no se programa (espera confirmar su forma).
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, CambioDeLaOrdenInvalido, RecepcionDeCadena o
   *   SolicitudYaPendiente.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoDelCambio(datos.solicitud.motivo);
    const documentoDeRespaldo = documentoValido(datos.solicitud.documentoDeRespaldo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { ubicacion, antes } = await ordenPorCambiar(this.dependencias, datos.descuentoId);
      await this.exigirDeAlimentos(antes);
      const clase = 'embargo_comun' as const;
      const nuevo = comoComun(await conceptoDelDescuento(this.dependencias.consultas, { clase }));
      const cambio = { ubicacion, antes, anterior: guardado(antes), nuevo, motivo, documentoDeRespaldo };
      return cambiarLaOrden(this.dependencias, { ...cambio, operador, vista: datos.vista });
    });
  }

  private async exigirDeAlimentos(antes: DescuentoDto): Promise<void> {
    if (antes.clase !== 'embargo_alimentos' || !(await admiteCorreccion(this.dependencias, antes))) {
      throw new CambioDeLaOrdenInvalido('Solo se corrige la clase de unos alimentos vigentes o ya cubiertos.');
    }
    if (await this.dependencias.ordenes.estaEncadenada(antes.id)) throw new RecepcionDeCadena();
  }
}
