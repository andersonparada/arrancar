import type { DocumentoPorAnular } from '../pagos/pagos-del-documento.js';
import type { PagoGuardado } from '../../puertos/puertos-de-pagos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import {
  avisosDeBajaPorPeriodo,
  causaDeAnulacionValida,
  motivoDeAnulacionValido,
  type CausaDeAnulacion,
} from '../../../dominio/baja-de-documento.js';
import type { RespuestaDelDinero } from '../../../dominio/solicitud-de-pago.js';
import type { DestinoDeDocumento } from '../../../dominio/destinos-de-documento.js';
import { DocumentoAnulado } from '../../../dominio/eventos.js';
import type { AnulacionDeDocumentoDto } from '../../dto/documento-ficha.dto.js';
import type {
  DocumentoGuardado,
  RepositorioDeDocumentosGuardados,
} from '../../puertos/puertos-de-baja-de-documentos.js';
import type { DestinosDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import type { ControlDePeriodos } from '../../puertos/puertos-de-periodos.js';
import type { RepositorioDeDatosFiscalesDeEmpresa } from '../../puertos/repositorios-de-datos-fiscales.js';
import { avisarAnulacion } from './destino-de-la-baja.js';
import { exigirQueSePuedaAnular, quitarElRespaldo, type DependenciasDelRespaldo } from './respaldo-en-la-baja.js';
import { bajaDelPeriodo } from './credito-de-la-empresa.js';
import { declaracionDe } from './declaracion-del-documento.js';
import { dejarRetencionesPorResolver, type DependenciasDeRetencionesDeLaBaja } from './retenciones-de-la-baja.js';
import { COMO_SEGUIR_CON_UNA_FEL_ANULADA } from '../../errores-de-periodos.js';
import { exigirPeriodoAbierto } from './guardia-del-periodo.js';
import type { PagosDelDocumento } from '../pagos/pagos-del-documento.js';
import { dtoDeFicha } from './dto-de-ficha.js';
import { exigirQueLaBajaRespeteElTope, type DependenciasDelTopeDeLaBaja } from './tope-de-la-baja.js';

interface Dependencias extends DependenciasDeRetencionesDeLaBaja, DependenciasDelTopeDeLaBaja, DependenciasDelRespaldo {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosGuardados;
  destinos: DestinosDeDocumentos;
  control: ControlDePeriodos;
  /** La fila de la bandeja de DTE enlazada con el documento vuelve a `pendiente`. */
  bandeja: EnlaceConLaBandeja;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
  pagos?: PagosDelDocumento;
}

export interface PeticionDeAnulacion {
  documentoId: string;
  causa: CausaDeAnulacion;
  motivo: string;
  /** El destino que pide la anulación (orden `anular_documento`): ya hizo lo suyo, así que no se le avisa. */
  origen?: DestinoDeDocumento;
  /** Qué pasó con el dinero, si la factura tiene pagos. */
  dinero?: RespuestaDelDinero | null;
}

/** Si el emisor ya anuló la FEL, el rechazo por período declarado explica cómo seguir. */
const comoSeguirSegunLaCausa = (causa: string): string | null =>
  causa === 'fel_anulada_por_el_emisor' ? COMO_SEGUIR_CON_UNA_FEL_ANULADA : null;

/**
 * Anula el registro de un documento vigente (no la FEL: solo su emisor la anula en la SAT) con su causa y su motivo: avisa al destino (`documento_por_anular`) antes de cambiar nada, lo
 * deja `anulado` con su fecha y usuario (su número queda libre), devuelve a `pendiente` su fila de la bandeja de DTE, deja sus retenciones con monto «por resolver», lo audita con la ficha anterior y, tras confirmar,
 * publica `documento_anulado`. Si el período es anterior al mes actual avisa que puede estar declarado. Si el destino
 * lo rechaza, no cambia nada. Lo usan la ruta y la orden del mediador.
 */
export class AnularDocumento {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si no existe; MotivoDeAnulacionInvalido si falta o pasa de 300 caracteres;
   *   CausaDeAnulacionInvalida si no es de la lista.
   * @throws DocumentoYaAnulado, DocumentoConNotasVigentes o NotaDeDebitoSostieneNotasDeCredito si no se puede anular.
   * @throws el error del destino si rechaza la anulación.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeAnulacion): Promise<AnulacionDeDocumentoDto> {
    const causa = causaDeAnulacionValida(peticion.causa);
    const motivo = motivoDeAnulacionValido(peticion.motivo);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.dependencias.pagos?.tomarTurnoDelDinero(operador, { dinero: peticion.dinero });
      const { declarado, ...resultado } = await this.anular(operador, { ...peticion, causa, motivo });
      const datos = { documento: resultado.documento, causa, periodoDeclarado: declarado };
      await publicadorEventos.publicar([await this.evento(operador, datos)]);
      return resultado;
    });
  }

  /** `documento_anulado` versión 2: la fecha contable de la anulación (hoy) y si el documento ya se declaró. */
  private async evento(
    operador: Operador,
    datos: { documento: AnulacionDeDocumentoDto['documento']; causa: CausaDeAnulacion; periodoDeclarado: boolean },
  ): Promise<DocumentoAnulado> {
    const { documento, causa, periodoDeclarado } = datos;
    const { id: documentoId, destino } = documento;
    return new DocumentoAnulado({
      ...{ documentoId, empresaId: operador.empresaId, destino, causa, periodoDeclarado },
      fecha: await this.dependencias.reloj.hoy(operador),
    });
  }

  private async anular(
    operador: Operador,
    { documentoId, causa, motivo, origen, dinero = null }: PeticionDeAnulacion,
  ): Promise<AnulacionDeDocumentoDto & { declarado: boolean }> {
    const { repositorio, control } = this.dependencias;
    const guardado = await repositorio.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    exigirQueSePuedaAnular(guardado);
    await exigirQueLaBajaRespeteElTope(this.dependencias, guardado);
    await exigirPeriodoAbierto(control, guardado.documento.periodo, comoSeguirSegunLaCausa(causa));
    await this.avisarAlDestino(operador, guardado, { documentoId, causa, motivo, origen });
    const pagados = await this.marcarAnulado(operador, { documentoId, motivo, causa });
    await this.dependencias.bandeja.soltar(documentoId);
    await this.auditar(guardado, `${causa}: ${motivo}`);
    const delDinero = await this.contestarPorElDinero(operador, { documentoId, motivo, dinero }, pagados);
    await quitarElRespaldo(this.dependencias, operador, { guardado, motivo });
    const avisosDeRetenciones = await dejarRetencionesPorResolver(this.dependencias, documentoId);
    const anulado = (await repositorio.buscar(documentoId, false)) ?? guardado;
    const { declaracion, avisos } = await this.avisosDelPeriodo(operador, guardado);
    return {
      documento: dtoDeFicha(anulado),
      avisos: [...avisos, ...avisosDeRetenciones, ...delDinero],
      declarado: declaracion !== null,
    };
  }

  /** Lo que la respuesta sobre el dinero hace con los pagos de la factura anulada. */
  private async contestarPorElDinero(
    operador: Operador,
    baja: DocumentoPorAnular,
    pagados: PagoGuardado[],
  ): Promise<string[]> {
    return (await this.dependencias.pagos?.despuesDeAnular(operador, baja, pagados)) ?? [];
  }

  /** La factura de un recibo nunca se mandó a su destino (allá está el recibo): a él no se le avisa. */
  private avisarAlDestino(operador: Operador, guardado: DocumentoGuardado, peticion: PeticionDeAnulacion) {
    const { destino } = guardado.documento;
    const origen = guardado.respaldo.recibos.length > 0 ? destino : peticion.origen;
    return avisarAnulacion(this.dependencias.destinos, operador, { ...peticion, destino, origen });
  }

  /** La declaración en la que iba el documento y lo que hay que avisar por su período. */
  private async avisosDelPeriodo(operador: Operador, guardado: DocumentoGuardado) {
    const { control, reloj, datosFiscalesDeEmpresa } = this.dependencias;
    const { periodo, tipo } = guardado.documento;
    const declaracion = await declaracionDe(control, guardado);
    const baja = await bajaDelPeriodo(datosFiscalesDeEmpresa, operador.empresaId, periodo);
    const esNotaDeCredito = tipo === 'nota_de_credito';
    const avisos = avisosDeBajaPorPeriodo({ ...baja, declaracion, esNotaDeCredito }, await reloj.hoy(operador));
    return { declaracion, avisos };
  }

  /** Deja el documento anulado; devuelve los pagos que tenía, para resolver después su dinero. */
  private async marcarAnulado(
    operador: Operador,
    { documentoId, motivo, causa }: Pick<PeticionDeAnulacion, 'documentoId' | 'motivo' | 'causa'>,
  ) {
    const pagados = (await this.dependencias.pagos?.antesDeAnular(documentoId)) ?? [];
    await this.dependencias.repositorio.anular(documentoId, { anuladoPor: operador.usuarioId, motivo, causa });
    return pagados;
  }

  private auditar(guardado: DocumentoGuardado, motivo: string): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'libro-de-compras.documentos',
      registroId: guardado.documento.id,
      accion: 'anular',
      anterior: dtoDeFicha(guardado),
      motivo,
    });
  }
}
