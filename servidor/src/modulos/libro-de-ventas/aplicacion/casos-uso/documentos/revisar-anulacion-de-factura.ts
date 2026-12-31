import { anioDe } from '../../../../core/calendario/dominio/fecha-iso.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { exigirAnulable } from '../../../dominio/baja-de-documento.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import type { FuenteDeCalendario } from '../../../dominio/calendario-laboral.js';
import { vencimientoDeLaDeclaracionDelIva } from '../../../dominio/plazo-de-anulacion-en-la-sat.js';
import type {
  ControlDePeriodosParaVentas,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import { revisarElPeriodo } from './guardia-del-periodo.js';

export const AVISO_DE_RETENCION_AL_ANULAR =
  'El cliente retiene sobre esta factura: avísele que se anuló para que anule también su constancia.';

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  repositorio: Pick<RepositorioDeDocumentosDeVenta, 'buscar' | 'sustitutaDe'>;
  control: ControlDePeriodosParaVentas;
  calendario: FuenteDeCalendario;
}

/** Atiende `libro-de-ventas.revisar_anulacion_de_factura`: no cambia nada. */
export class RevisarAnulacionDeFactura {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado, DocumentoYaAnulado, DocumentoConNotasVigentes o PeriodoDeclarado. */
  async ejecutar(operador: Operador, { documentoId }: { documentoId: string }) {
    const { unidadDeTrabajo, repositorio, control, calendario } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await repositorio.buscar(documentoId, true);
      if (!guardado) throw new RecursoNoEncontrado('El documento');
      exigirAnulable(guardado.hechos);
      const { periodo, retenciones } = guardado.ficha;
      const delPeriodo = await revisarElPeriodo(control, periodo);
      // La SAT cuenta el plazo desde la factura que vale, que puede ser de un mes posterior al del impuesto.
      const sustituta = await repositorio.sustitutaDe(documentoId);
      const mes = primerDiaDelMes(sustituta?.fecha ?? guardado.ficha.fechaEmision);
      const anio = anioDe(mes);
      const venceEl = vencimientoDeLaDeclaracionDelIva(mes, await calendario.paraAnios([anio, anio + 1]));
      const deRetencion = retenciones.length > 0 ? [AVISO_DE_RETENCION_AL_ANULAR] : [];
      return { venceEl, avisos: [...delPeriodo, ...deRetencion] };
    });
  }
}
