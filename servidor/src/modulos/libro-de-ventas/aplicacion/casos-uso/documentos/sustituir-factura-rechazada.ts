import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { SustitucionDeFactura } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-baja.js';
import { SustitutaAnteriorALaRechazada, SustitutaYaRegistrada } from '../../../dominio/errores-de-una-venta.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import type {
  ControlDePeriodosParaVentas,
  NumeracionSustituta,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { DocumentoDeVentaFichaDto } from '../../dto/documento-de-venta.dto.js';
import { dtoDeDteEmitido } from '../bandeja/dto-de-dte-emitido.js';
import { revisarElPeriodo } from './guardia-del-periodo.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosDeVenta;
  control: ControlDePeriodosParaVentas;
  auditoria: Auditoria;
  bandeja: Pick<EnlaceConLaBandeja, 'sustituir'>;
}

/**
 * Orden `libro-de-ventas.sustituir_documento` (causa `rechazado_por_la_sat`, §8.6): en su mes, el mismo documento
 * cambia de numeración; en otro, guarda los datos de la sustituta. No publica eventos: no hay segundo ingreso, cargo ni salida de inventario.
 */
export class SustituirFacturaRechazada {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado, DocumentoYaAnulado, SustitutaAnteriorALaRechazada, SustitutaYaRegistrada,
   *   PeriodoDeclarado.
   */
  ejecutar(operador: Operador, datos: SustitucionDeFactura): Promise<{ serie: string; numero: string }> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { ficha, sustituta, enSuMes } = await this.exigirSustituible(datos);
      const numeracion = {
        serie: datos.serie.toUpperCase(),
        numero: datos.numero.toUpperCase(),
        autorizacionFel: datos.autorizacionFel,
        fechaEmision: datos.fechaEmision,
      };
      await this.exigirQueNoEsteYaRegistrada(ficha, numeracion);
      // En otro mes el documento no se toca: su mes ya pudo declararse y sus montos no cambian.
      if (enSuMes) await repositorio.sustituirNumeracion(datos.documentoId, numeracion);
      else await repositorio.anotarSustituta(datos.documentoId, numeracion);
      await auditoria.registrar({
        ...{ recurso: 'libro-de-ventas.documentos', registroId: datos.documentoId, accion: 'corregir' },
        ...{ motivo: 'rechazado_por_la_sat', anterior: ficha },
      });
      await this.cambiarEnLaBandeja(operador, sustituta?.autorizacion ?? ficha.autorizacionFel, datos);
      return { serie: numeracion.serie, numero: numeracion.numero };
    });
  }

  /** @throws SustitutaYaRegistrada */
  private async exigirQueNoEsteYaRegistrada(ficha: DocumentoDeVentaFichaDto, numeracion: NumeracionSustituta) {
    const { repositorio } = this.dependencias;
    const clave = { tipoOTipoDte: ficha.tipoDte ?? ficha.tipo, ...numeracion };
    const repetido = await repositorio.buscarRepetido(clave, ficha.id);
    if (!repetido) return;
    throw new SustitutaYaRegistrada((await repositorio.buscar(repetido.id, false))!.ficha);
  }

  private async cambiarEnLaBandeja(operador: Operador, anterior: string | null, datos: SustitucionDeFactura) {
    const { bandeja, auditoria } = this.dependencias;
    const sustituta = `${datos.serie}-${datos.numero}`.toUpperCase();
    const descartada = await bandeja.sustituir({
      ...{ documentoId: datos.documentoId, sustituta, por: operador.usuarioId },
      ...{ autorizacionAnterior: anterior, autorizacionNueva: datos.autorizacionFel },
    });
    if (!descartada) return;
    await auditoria.registrar({
      ...{ recurso: 'libro-de-ventas.dte-emitidos', registroId: descartada.id.valor, accion: 'descartar' },
      ...{ motivo: 'rechazado_por_la_sat', anterior: dtoDeDteEmitido(descartada) },
    });
  }

  private async exigirSustituible({ documentoId, fechaEmision, motivoDelMesDeclarado }: SustitucionDeFactura) {
    const { repositorio, control } = this.dependencias;
    const guardado = await repositorio.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    if (guardado.hechos.anulado) throw new DocumentoYaAnulado();
    const sustituta = await repositorio.sustitutaDe(documentoId);
    const { ficha } = guardado;
    if (fechaEmision < (sustituta?.fecha ?? ficha.fechaEmision)) throw new SustitutaAnteriorALaRechazada();
    const enSuMes = !sustituta && primerDiaDelMes(fechaEmision) === primerDiaDelMes(ficha.fechaEmision);
    if (enSuMes) await revisarElPeriodo(control, ficha.periodo, motivoDelMesDeclarado);
    return { ficha, sustituta, enSuMes };
  }
}
