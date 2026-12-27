import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ClaseDeDescuento } from '../../../dominio/datos-de-descuento.js';
import { COLUMNAS_DE_LA_ORDEN } from '../../../dominio/embargos/columnas-de-la-orden.js';
import { comoAlimentos, type AlimentosSegunElOficio } from '../../../dominio/embargos/correccion-de-clase.js';
import { documentoValido } from '../../../dominio/embargos/documento-de-respaldo.js';
import { CambioDeLaOrdenInvalido } from '../../../dominio/embargos/errores-de-embargo.js';
import { RecepcionDeCadena } from '../../../dominio/embargos/errores-de-continuacion.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { conceptoDelDescuento } from '../descuentos/dependencias-de-descuentos.js';
import { admiteCorreccion } from './aplicar-autorizacion.js';
import { cambiarLaOrden, motivoDelCambio, ordenPorCambiar } from './cambio-de-la-orden.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { retencionesDeLaOrden } from './medir-lo-de-mas.js';

export interface ClasePorCorregir {
  documentoDeRespaldo: string;
  motivo: string;
  /** La aclaración del juzgado, que pide la segunda corrección de la clase. */
  resolucionId?: string | null | undefined;
  /** Lo que dice el oficio de alimentos: solo al pasar de común a alimentos. */
  alimentos?: AlimentosSegunElOficio | null | undefined;
}

type Datos = { descuentoId: string; solicitud: ClasePorCorregir; vista: VistaDeDescuentos };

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
const COMO_COMUN = {
  clase: 'embargo_comun',
  alcanza_indemnizacion: false,
  alimentos_atrasados_desde: null,
  inicio_segun_el_oficio: null,
  rige_desde: null,
  alcanza_lo_retenido: null,
  trae_atrasos: null,
  monto_de_atrasos: null,
};

export class CorregirClase {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Corrige la clase de una orden que se registró mal, en los dos sentidos: lo autoriza otra persona con el oficio a la
   * vista y mientras tanto rige lo de antes. La base exige que sea la única orden de la persona y sin devoluciones ni
   * otros cambios pendientes.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, CambioDeLaOrdenInvalido, RecepcionDeCadena,
   *   DescuentoInvalido, SolicitudYaPendiente o CambioProtegido.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoDelCambio(datos.solicitud.motivo);
    const documentoDeRespaldo = documentoValido(datos.solicitud.documentoDeRespaldo);
    const { resolucionId, alimentos } = datos.solicitud;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { ubicacion, antes } = await ordenPorCambiar(this.dependencias, datos.descuentoId);
      await this.exigirCorregible(antes, alimentos ? 'embargo_comun' : 'embargo_alimentos');
      const nuevo = alimentos ? await this.deAlimentos(antes, alimentos) : await this.deComun();
      const cambio = { ubicacion, antes, anterior: guardado(antes), nuevo, motivo, documentoDeRespaldo, resolucionId };
      return cambiarLaOrden(this.dependencias, { ...cambio, operador, vista: datos.vista });
    });
  }

  private async deComun() {
    const conceptoId = await conceptoDelDescuento(this.dependencias.consultas, { clase: 'embargo_comun' });
    return { ...COMO_COMUN, concepto_id: conceptoId };
  }

  private async deAlimentos(antes: DescuentoDto, escrito: AlimentosSegunElOficio) {
    const { persona } = await retencionesDeLaOrden(this.dependencias, antes.id);
    const periodos = (persona?.lineas ?? [])
      .filter(({ descuentoId }) => descuentoId === antes.id)
      .map(({ periodoHasta }) => periodoHasta)
      .sort();
    const columnas = comoAlimentos(escrito, { ...antes, primerPeriodoRetenido: periodos[0] ?? null });
    const conceptoId = await conceptoDelDescuento(this.dependencias.consultas, { clase: 'embargo_alimentos' });
    return { ...columnas, concepto_id: conceptoId };
  }

  private async exigirCorregible(antes: DescuentoDto, desde: ClaseDeDescuento): Promise<void> {
    if (antes.clase !== desde || !(await admiteCorreccion(this.dependencias, antes))) {
      const sentido = desde === 'embargo_comun' ? 'un embargo común a alimentos' : 'unos alimentos a embargo común';
      throw new CambioDeLaOrdenInvalido(`Solo se corrige ${sentido} en una orden vigente o ya cubierta.`);
    }
    if (await this.dependencias.ordenes.estaEncadenada(antes.id)) throw new RecepcionDeCadena();
  }
}
