import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { exigirAnulable, fechaDeAnulacionValida, motivoDeAnulacionValido } from '../../../dominio/baja-de-documento.js';
import { LigaNoValida, NO_SE_PUEDE_SOLTAR } from '../../../dominio/liga-con-ventas.js';
import type { AnulacionDeDocumentoDeVentaDto, DocumentoDeVentaFichaDto } from '../../dto/documento-de-venta.dto.js';
import { AnulacionNoConfirmadaPorLaSat, DestinoActivoParaReflejar } from '../../errores.js';
import type {
  ControlDePeriodosParaVentas,
  DestinosDeVenta,
  DocumentoGuardadoDeVenta,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { RepositorioDeDteEmitidos } from '../../puertos/puertos-de-la-bandeja.js';
import type { RetencionesDeLasBajas } from '../retenciones/retenciones-de-las-bajas.js';
import { exigirQueLasNotasSigaCabiendo } from './bajas-con-el-destino.js';
import { eventoDeAnulacion } from './documento-para-otros-modulos.js';
import {
  LiquidacionesDelDocumento,
  type ContrapartidaDeAnulacion,
  type DependenciasDeLiquidaciones,
} from './liquidaciones-del-documento.js';
import { revisarElPeriodo } from './guardia-del-periodo.js';

const CAUSA = 'fel_anulada_en_la_sat';
const MOTIVO_POR_OMISION = 'Anulado por el emisor en la SAT';

interface Dependencias extends DependenciasDeLiquidaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosDeVenta;
  destinos: DestinosDeVenta;
  filasDeLaBandeja: RepositorioDeDteEmitidos;
  control: ControlDePeriodosParaVentas;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  retencionesDeLasBajas: RetencionesDeLasBajas;
}

/**
 * «Reflejar anulación de la SAT» (`docs/modulos/diseno-ventas-y-caja.md` §24.8-A): el DTE ya está anulado en la SAT y su
 * destino (la cartera) está desactivado, así que el libro lo anula sin contar con él. El aviso `documento_por_anular` sale
 * como en la anulación normal: no llega al módulo apagado, pero sí a quien ligó el documento. Solo se acepta si la bandeja trae ese
 * DTE como anulado: la fecha es la de la SAT, nunca se presume. Es la **única excepción** a que un documento de un
 * destino inactivo no se anule. No toca venta, cargo ni existencias; deja `anulacion_pendiente_en_destino_en` para que
 * el destino lo resuelva al reactivarse (mientras tanto ese cargo no admite cobros).
 */
export class ReflejarAnulacionDeLaSat {
  private readonly liquidaciones: LiquidacionesDelDocumento;

  constructor(private readonly dependencias: Dependencias) {
    this.liquidaciones = new LiquidacionesDelDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, DocumentoYaAnulado, DocumentoConNotasVigentes, DestinoActivoParaReflejar,
   *   AnulacionNoConfirmadaPorLaSat, MotivoDeAnulacionInvalido, FechaDeAnulacionInvalida, PeriodoDeclarado, LigaNoValida.
   */
  async ejecutar(
    operador: Operador,
    peticion: { documentoId: string; motivo?: string | null },
  ): Promise<AnulacionDeDocumentoDeVentaDto> {
    const motivo = motivoDeAnulacionValido(peticion.motivo ?? MOTIVO_POR_OMISION);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { salida, contrapartida } = await this.reflejar(operador, peticion.documentoId, motivo);
      await publicadorEventos.publicar([eventoDeAnulacion(operador, salida.documento, contrapartida)]);
      return salida;
    });
  }

  private async reflejar(
    operador: Operador,
    documentoId: string,
    motivo: string,
  ): Promise<{ salida: AnulacionDeDocumentoDeVentaDto; contrapartida: ContrapartidaDeAnulacion }> {
    const { repositorio, control, retencionesDeLasBajas } = this.dependencias;
    const guardado = await this.cargar(operador, documentoId);
    const { ficha } = guardado;
    const fecha = await this.fechaValida(operador, ficha);
    const avisosDelPeriodo = await revisarElPeriodo(control, ficha.periodo);
    await exigirQueLasNotasSigaCabiendo(repositorio, guardado);
    // Antes de anular, como en la anulación normal: así los candados se toman en el mismo orden.
    await this.avisarPorAnular(operador, ficha, motivo);
    await this.anular(operador, ficha, { motivo, fecha });
    const contrapartida = await this.liquidar(operador, ficha);
    const avisos = await retencionesDeLasBajas.alAnular(operador, ficha, motivo);
    const anulado = await repositorio.buscar(ficha.id, false);
    const salida = {
      documento: anulado!.ficha,
      avisos: [...avisosDelPeriodo, ...avisos],
      quedoDineroAFavor: false,
    };
    return { salida, contrapartida };
  }

  /** Sin exigir el destino activo: aquí está apagado y los demás módulos deben enterarse. */
  private async avisarPorAnular(operador: Operador, ficha: DocumentoDeVentaFichaDto, motivo: string): Promise<void> {
    const aviso = { documentoId: ficha.id, destino: ficha.destino, motivo };
    await this.dependencias.destinos.avisarPorAnular(operador, aviso);
  }

  /** La misma regla que al anular a mano; lo cobrado de contado queda «por clasificar». */
  private async liquidar(operador: Operador, ficha: DocumentoDeVentaFichaDto): Promise<ContrapartidaDeAnulacion> {
    const contrapartida = await this.liquidaciones.alAnular(operador, ficha, { pedida: null, sinElegir: true });
    await this.liquidaciones.guardar(contrapartida.filas);
    return contrapartida;
  }

  /** El documento bloqueado, anulable, con su destino desactivado y sin ventas ligadas que soltar allí. */
  private async cargar(operador: Operador, documentoId: string): Promise<DocumentoGuardadoDeVenta> {
    const guardado = await this.dependencias.repositorio.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    exigirAnulable(guardado.hechos);
    await this.exigirDestinoDesactivado(operador, guardado.ficha);
    // Con el destino apagado nadie soltaría la liga: la venta quedaría atada a una factura anulada.
    if (guardado.hechos.ligaVentas) throw new LigaNoValida(NO_SE_PUEDE_SOLTAR);
    return guardado;
  }

  private async fechaValida(operador: Operador, ficha: DocumentoDeVentaFichaDto): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fechaDeLaSat = await this.fechaDeLaSat(ficha);
    return fechaDeAnulacionValida({ causa: CAUSA, fecha: fechaDeLaSat }, { emision: ficha.fechaEmision, hoy });
  }

  private async anular(
    operador: Operador,
    ficha: DocumentoDeVentaFichaDto,
    baja: { motivo: string; fecha: string },
  ): Promise<void> {
    const { repositorio, auditoria } = this.dependencias;
    const { motivo, fecha } = baja;
    await repositorio.anular(ficha.id, {
      anuladoPor: operador.usuarioId,
      motivo,
      causa: CAUSA,
      fecha,
      pendienteEnElDestino: true,
    });
    await auditoria.registrar({
      recurso: 'libro-de-ventas.documentos',
      registroId: ficha.id,
      accion: 'anular',
      anterior: ficha,
      motivo: `${CAUSA}: ${motivo}`,
    });
  }

  /** Solo un documento que va a un destino que hoy está desactivado se refleja; con el destino activo se anula normalmente. */
  private async exigirDestinoDesactivado(operador: Operador, ficha: DocumentoDeVentaFichaDto): Promise<void> {
    const activos = await this.dependencias.destinos.activos(operador);
    if (ficha.destino === null || activos.includes(ficha.destino)) throw new DestinoActivoParaReflejar();
  }

  /** La fecha en que la SAT anuló ese DTE, según la bandeja; sin esa fila anulada no se refleja nada. */
  private async fechaDeLaSat(ficha: DocumentoDeVentaFichaDto): Promise<string> {
    const autorizacion = ficha.autorizacionFel;
    const fila = autorizacion
      ? await this.dependencias.filasDeLaBandeja.buscarPorAutorizacion(autorizacion, true)
      : null;
    const datos = fila?.instantanea();
    if (!datos || datos.estadoSat !== 'anulado' || datos.anuladoEnLaSatEl === null) {
      throw new AnulacionNoConfirmadaPorLaSat();
    }
    return datos.anuladoEnLaSatEl;
  }
}
