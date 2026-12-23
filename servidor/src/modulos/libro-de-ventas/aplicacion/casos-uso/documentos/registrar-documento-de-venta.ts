import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { armarDocumentoDeVenta, type SolicitudArmada } from '../../../dominio/armado-del-documento.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import { confirmacionDeFespDePersonaJuridica } from '../../../dominio/fesp-a-persona-juridica.js';
import { DocumentoDeVentaRegistrado } from '../../../dominio/eventos.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { resolverTipoDeDocumento } from '../../../dominio/resolver-tipo.js';
import type { RegistroDeDocumentoDeVentaDto } from '../../dto/documento-de-venta.dto.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';
import { DocumentoRepetido } from '../../errores.js';
import type {
  CatalogosParaDocumentos,
  ClaveDeDocumentoDeVenta,
  ControlDePeriodosParaVentas,
  DestinosDeVenta,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import { motivoDeLaNotaDeCredito } from '../../../dominio/retenciones/ajuste-por-nota-de-credito.js';
import type { RetencionesAlRegistrar, RetencionesPreparadas } from '../retenciones/retenciones-al-registrar.js';
import type { RetencionesDeLasBajas } from '../retenciones/retenciones-de-las-bajas.js';
import { CargadorDeContexto, type DependenciasDelCargador } from './cargador-de-contexto.js';
import type { LiquidacionDeDocumento } from '../../../dominio/liquidacion/liquidacion-de-documento.js';
import { paraElDestino, paraElEvento } from './documento-para-otros-modulos.js';
import { LiquidacionesDelDocumento, type DependenciasDeLiquidaciones } from './liquidaciones-del-documento.js';
import { revisarElPeriodo } from './guardia-del-periodo.js';
import { resolverLineas } from './resolutor-de-lineas.js';

interface Dependencias extends DependenciasDelCargador, DependenciasDeLiquidaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosDeVenta;
  catalogos: CatalogosParaDocumentos;
  control: ControlDePeriodosParaVentas;
  destinos: DestinosDeVenta;
  bandeja: EnlaceConLaBandeja;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  retencionesAlRegistrar: RetencionesAlRegistrar;
  retencionesDeLasBajas: RetencionesDeLasBajas;
}

/** Lo que el controlador sabe del usuario y el caso de uso no puede averiguar solo. */
export interface OpcionesDeRegistro {
  /** Tiene `libro-de-ventas.documentos.liquidar-sin-dinero`. */
  puedeLiquidarSinDinero?: boolean;
  /** Solo lo fija Ventas y cobros con un turno abierto; la ruta HTTP nunca lo pone. */
  conTurno?: boolean;
}

const claveDe = (documento: DocumentoDeVenta): ClaveDeDocumentoDeVenta => ({
  tipoOTipoDte: documento.tipoDte ?? documento.tipo,
  serie: documento.serie,
  numero: documento.numero,
  autorizacionFel: documento.autorizacionFel,
});

/** La solicitud con el tipo resuelto, las líneas en centavos y el IVA del DTE en centavos. */
function solicitudArmada(
  solicitud: SolicitudDeDocumentoDeVenta,
  resto: Pick<SolicitudArmada, 'tipo' | 'tipoDte' | 'lineas'>,
): SolicitudArmada {
  return { ...solicitud, ...resto, ivaDelDte: solicitud.ivaDelDte ? aCentavos(solicitud.ivaDelDte) : null };
}

/**
 * Registra un documento de venta (`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §7.1): toma el régimen de la
 * empresa **del mes del documento**, valida las reglas fiscales del dominio (derogación, fecha de inicio, notas,
 * receptor, destino), calcula líneas y totales, rechaza el repetido, lo guarda con sus líneas y, si va a la cartera, le
 * manda `cuentas-por-cobrar.recibir_documento` en la misma transacción (si responde con error, no se registra nada).
 * Si tiene FEL, deja registrada la fila de la bandeja de la SAT con esa autorización. Tras confirmar publica
 * `documento_registrado`. Un documento no se edita: se anula o se elimina.
 */
export class RegistrarDocumentoDeVenta {
  private readonly cargador: CargadorDeContexto;
  private readonly liquidaciones: LiquidacionesDelDocumento;

  constructor(private readonly dependencias: Dependencias) {
    this.cargador = new CargadorDeContexto(dependencias);
    this.liquidaciones = new LiquidacionesDelDocumento(dependencias);
  }

  /**
   * @throws las reglas del dominio y de `CargadorDeContexto`; PeriodoDeclarado, DocumentoRepetido, y el error de la
   *   cartera si rechaza el documento.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeDocumentoDeVenta,
    opciones: OpcionesDeRegistro = {},
  ): Promise<RegistroDeDocumentoDeVentaDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { documento, liquidaciones, salida } = await this.registrar(operador, solicitud, opciones);
      await publicadorEventos.publicar([new DocumentoDeVentaRegistrado(paraElEvento(documento, liquidaciones))]);
      return salida;
    });
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeDocumentoDeVenta, opciones: OpcionesDeRegistro) {
    const { retencionesAlRegistrar } = this.dependencias;
    const avisosDelPeriodo = await revisarElPeriodo(this.dependencias.control, primerDiaDelMes(solicitud.fechaEmision));
    const contexto = await this.armar(operador, solicitud);
    const { armado, regimen } = contexto;
    const { documento } = armado;
    const claveRepetida = claveDe(documento);
    await this.exigirQueNoEsteRepetido(claveRepetida);
    const retenciones = await retencionesAlRegistrar.preparar(operador, documento, regimen);
    const liquidaciones = await this.armarLiquidaciones(operador, { documento, solicitud, retenciones, opciones });
    const avisoDeReregistro = await this.avisoDeNuevoRegistro(claveRepetida);
    await this.guardar(documento, { retenciones, liquidaciones, confirmacion: contexto.confirmacion });
    const avisosDeLasNotas = await this.ajustarLaFacturaDeLaNota(documento, liquidaciones);
    const avisosDelDestino = await this.enviarAlDestino(operador, documento, contexto);
    const guardado = await this.dependencias.repositorio.buscar(documento.id, false);
    const avisos = [
      ...avisosDelPeriodo,
      ...armado.avisos,
      ...retenciones.avisos,
      ...avisoDeReregistro,
      ...avisosDeLasNotas,
      ...avisosDelDestino,
    ];
    return { documento, liquidaciones, salida: { documento: guardado!.ficha, avisos } };
  }

  /** La factura especial de una persona jurídica deja constancia de quién la confirmó y por qué. */
  private async auditarLaConfirmacion(documentoId: string, motivo: string | null): Promise<void> {
    if (motivo === null) return;
    const guardado = await this.dependencias.repositorio.buscar(documentoId, false);
    await this.dependencias.auditoria.registrar({
      recurso: 'libro-de-ventas.documentos',
      registroId: documentoId,
      accion: 'confirmar',
      anterior: guardado!.ficha,
      motivo: `fesp_a_persona_juridica: ${motivo}`,
    });
  }

  /** Cómo se liquida el documento sin destino: la clase, el reparto y lo que suman las retenciones de esta transacción. */
  private armarLiquidaciones(
    operador: Operador,
    datos: {
      documento: DocumentoDeVenta;
      solicitud: SolicitudDeDocumentoDeVenta;
      retenciones: RetencionesPreparadas;
      opciones: OpcionesDeRegistro;
    },
  ): Promise<LiquidacionDeDocumento[]> {
    const { documento, solicitud, retenciones, opciones } = datos;
    return this.liquidaciones.armar(operador, documento, {
      pedidas: solicitud.liquidacion,
      retencionesCentavos: retenciones.retenciones.reduce((suma, retencion) => suma + retencion.monto, 0),
      puedeLiquidarSinDinero: opciones.puedeLiquidarSinDinero ?? false,
      conTurno: opciones.conTurno ?? false,
    });
  }

  /** El documento con sus líneas, el enlace con la bandeja, sus retenciones y su liquidación, en ese orden (las llaves lo exigen). */
  private async guardar(
    documento: DocumentoDeVenta,
    preparado: {
      retenciones: RetencionesPreparadas;
      liquidaciones: readonly LiquidacionDeDocumento[];
      confirmacion: string | null;
    },
  ): Promise<void> {
    await this.dependencias.repositorio.agregar(documento);
    await this.enlazarConLaBandeja(documento);
    await this.dependencias.retencionesAlRegistrar.guardar(preparado.retenciones);
    await this.liquidaciones.guardar(preparado.liquidaciones);
    await this.auditarLaConfirmacion(documento.id, preparado.confirmacion);
  }

  /** Un documento con FEL deja `registrado` la fila de la bandeja de la SAT con esa autorización, si la hay. */
  private async enlazarConLaBandeja(documento: DocumentoDeVenta): Promise<void> {
    if (documento.autorizacionFel) await this.dependencias.bandeja.enlazar(documento.autorizacionFel, documento.id);
  }

  /**
   * Lo que una nota, ya guardada, cambia en su factura: la de crédito rebaja en proporción las retenciones que aún no
   * tienen constancia ni descuento; y toda rebaja de «Clientes sin auxiliar» (de crédito o de abono) debe caber en lo
   * que la factura debe después de ese ajuste.
   */
  private async ajustarLaFacturaDeLaNota(
    documento: DocumentoDeVenta,
    liquidaciones: readonly LiquidacionDeDocumento[],
  ): Promise<string[]> {
    const avisos = await this.reajustarLasRetencionesDeLaFactura(documento);
    await this.liquidaciones.exigirQueLaRebajaAlcance(documento, liquidaciones);
    return avisos;
  }

  private async reajustarLasRetencionesDeLaFactura(documento: DocumentoDeVenta): Promise<string[]> {
    if (documento.tipo !== 'nota_de_credito' || !documento.documentoAfectadoId) return [];
    return this.dependencias.retencionesDeLasBajas.reajustarPorNotas(
      documento.documentoAfectadoId,
      motivoDeLaNotaDeCredito(documento),
    );
  }

  /** El contexto, las líneas y el documento armado con todas las reglas fiscales. */
  private async armar(operador: Operador, solicitud: SolicitudDeDocumentoDeVenta) {
    const { tipo, tipoDte } = resolverTipoDeDocumento(solicitud);
    const contexto = await this.cargador.cargar(operador, solicitud);
    const { lineas, tieneVentaDeActivo } = await resolverLineas(this.dependencias.catalogos, solicitud.lineas);
    const armado = armarDocumentoDeVenta(solicitudArmada(solicitud, { tipo, tipoDte, lineas }), contexto);
    const { regimen, destinosActivos } = contexto;
    const confirmacion = confirmacionDeFespDePersonaJuridica(armado.documento.tipo, regimen, solicitud.confirmar);
    return { armado, tieneVentaDeActivo, regimen, destinosActivos, confirmacion };
  }

  /**
   * Si va a la cartera, se la manda en la misma transacción; sus avisos se suman a los del registro. Una nota de una
   * factura que fue a un módulo desactivado se registra igual y se queda sin enviar: la bandeja la ingresa al reactivar.
   */
  private async enviarAlDestino(
    operador: Operador,
    documento: DocumentoDeVenta,
    { tieneVentaDeActivo, destinosActivos }: { tieneVentaDeActivo: boolean; destinosActivos: readonly string[] },
  ) {
    if (!documento.destino || !destinosActivos.includes(documento.destino)) return [];
    return this.dependencias.destinos.recibir(
      operador,
      documento.destino,
      paraElDestino(documento, tieneVentaDeActivo),
    );
  }

  private async exigirQueNoEsteRepetido(clave: ClaveDeDocumentoDeVenta): Promise<void> {
    const repetido = await this.dependencias.repositorio.buscarRepetido(clave);
    if (repetido) throw new DocumentoRepetido(repetido.id);
  }

  /** Un DTE con un registro anulado por error interno se vuelve a registrar, pero se pide confirmar que sigue vigente. */
  private async avisoDeNuevoRegistro(clave: ClaveDeDocumentoDeVenta): Promise<string[]> {
    const fecha = await this.dependencias.repositorio.fechaDeUnRegistroAnuladoPorError(clave);
    if (!fecha) return [];
    const [anio, mes, dia] = fecha.split('-');
    return [
      `Este DTE ya tuvo un registro anulado por error interno el ${dia}/${mes}/${anio}. Confirme en la Agencia Virtual que sigue vigente.`,
    ];
  }
}
