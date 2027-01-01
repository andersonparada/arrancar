import type { ContextoDelEventoDeRegistro } from '../../../dominio/datos-del-evento-de-registro.js';
import { contextoDelEventoDe } from './contexto-del-evento.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DatosFiscalesDeProveedor,
  RegimenDeIvaDeProveedor,
} from '../../../dominio/datos-fiscales-de-proveedor.js';
import type { DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import { esNota } from '../../../dominio/tipos-de-documento.js';
import { exigirOtraCausaCoherente } from '../../../dominio/otra-causa-sin-credito.js';
import type { PropuestaEnCero } from '../../../dominio/retencion-practicada.js';
import type { SolicitudDeDocumento, SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';
import type {
  CatalogosParaDocumentos,
  ConsultasDeDocumentos,
  DestinosDeDocumentos,
} from '../../puertos/puertos-de-documentos.js';
import type { RepositorioDeFacturasAnteriores } from '../../puertos/puertos-de-facturas-anteriores.js';
import { armarDocumento, retencionesDelDocumento, type DocumentoResuelto } from './armado-del-documento.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { conElMesCerrado } from './aviso-de-mes-cerrado.js';
import { avisosDelDocumento } from './avisos-del-documento.js';
import {
  CargadorDeContextoFiscal,
  type ContextoFiscal,
  type DependenciasDelCargador,
} from './cargador-de-contexto-fiscal.js';
import { GuardiaDelPeriodo } from './guardia-del-periodo.js';
import { revisarDestino } from './destino-del-registro.js';
import { resolverEncabezado, type EncabezadoResuelto } from './encabezado-del-documento.js';
import {
  calcularConTope,
  deLaFactura,
  exigirLaFechaDeLaFamilia,
  exigirPermisoDeAjuste,
  normalizar,
  sinElAvisoGenerico,
} from './pasos-del-preparador.js';
import { ResolutorDeFactura } from './resolutor-de-factura.js';
import type { FacturaAnteriorResuelta } from './resolutor-de-factura-anterior.js';
import { ResolutorDeLineas } from './resolutor-de-lineas.js';
import {
  convertirLineas,
  ResolutorDeMoneda,
  type ConversionDelDocumento,
  type DependenciasDelResolutorDeMoneda,
} from './resolutor-de-moneda.js';

export interface DependenciasDelPreparador extends DependenciasDelCargador, DependenciasDelResolutorDeMoneda {
  catalogos: CatalogosParaDocumentos;
  consultas: ConsultasDeDocumentos;
  destinos: DestinosDeDocumentos;
  facturasAnteriores: RepositorioDeFacturasAnteriores;
  periodosContables: PeriodosContables;
}

export interface OpcionesDePreparacion {
  /** Al registrar, la factura de la nota queda bloqueada hasta el fin de la transacción. */
  bloquearFactura: boolean;
  /** El usuario tiene `libro-de-compras.retenciones.ajustar`. */
  puedeAjustarRetenciones: boolean;
  /** Registrar exige un destino activo; la vista previa calcula sin él y, si no está activo, solo avisa. */
  exigirDestino: boolean;
  /** Al registrar, el período se toma y, si está declarado y bloqueado, se rechaza; la vista previa solo avisa. */
  bloquearPeriodo: boolean;
}

/** Lo que el paso de resolver necesita además de la solicitud. */
interface EntornoDeResolucion {
  contexto: ContextoFiscal;
  opciones: OpcionesDePreparacion;
  conversion: ConversionDelDocumento;
  operador: Operador;
}

/** El documento calculado, listo para guardar, con sus avisos y lo que falta hacerle al proveedor. */
export interface DocumentoPreparado {
  documento: DocumentoDeCompra;
  avisos: string[];
  /** El proveedor no tiene NIT: hay que mandarle `terceros.completar_nit` con este. */
  nitParaCompletar: string | null;
  /** El proveedor no tiene DPI y el vendedor de la factura especial es un CUI: hay que mandarle `terceros.completar_dpi`. */
  dpiParaCompletar: string | null;
  /** El proveedor no tenía datos fiscales y llegaron (o se dedujeron) unos: se guardan con el documento. */
  datosFiscalesPorGuardar: DatosFiscalesDeProveedor | null;
  /** El usuario confirmó que el proveedor cambió de régimen: se audita al registrar. */
  cambioDeRegimenConfirmado: boolean;
  /** El régimen de IVA con que se calculó al proveedor (el guardado, o el deducido de la familia). */
  regimenDelProveedor: RegimenDeIvaDeProveedor;
  /** Retenciones que el sistema dejó en cero por una ya practicada en un documento anulado: se auditan al registrar. */
  retencionesEnCero: PropuestaEnCero[];
  /** La nota corrige una factura del sistema anterior: su fila se crea o se corrige al registrar. */
  facturaAnterior: FacturaAnteriorResuelta | null;
  /** Lo que el evento de documento registrado necesita y el documento no guarda. */
  contextoDelEvento: ContextoDelEventoDeRegistro;
}

/**
 * Los pasos 1 a 8 de `RegistrarDocumento` (diseño §5), sin escribir nada: valida, resuelve catálogos y factura,
 * calcula, evalúa retenciones y reúne los avisos. Lo comparten la vista previa y el registro, así lo que se ve
 * antes de guardar es lo que se guarda. Se llama dentro de una unidad de trabajo.
 */
export class PreparadorDeDocumento {
  private readonly cargador: CargadorDeContextoFiscal;
  private readonly lineas: ResolutorDeLineas;
  private readonly facturas: ResolutorDeFactura;
  private readonly periodos: GuardiaDelPeriodo;
  private readonly moneda: ResolutorDeMoneda;

  constructor(private readonly dependencias: DependenciasDelPreparador) {
    this.periodos = new GuardiaDelPeriodo(dependencias);
    this.cargador = new CargadorDeContextoFiscal(dependencias);
    this.lineas = new ResolutorDeLineas(dependencias.catalogos);
    this.moneda = new ResolutorDeMoneda(dependencias);
    this.facturas = new ResolutorDeFactura(dependencias.consultas, dependencias.facturasAnteriores);
  }

  /**
   * @throws DestinoNoDisponible si se pide exigir el destino y su módulo no está activo en la cuenta.
   * @throws AccesoDenegado si cambia una retención sin el permiso de ajustarlas.
   * @throws las reglas del dominio de cada paso (NIT, tipo, líneas, nota de crédito, retenciones...).
   */
  async preparar(
    operador: Operador,
    pedida: SolicitudSinResolver,
    opciones: OpcionesDePreparacion,
  ): Promise<DocumentoPreparado> {
    const solicitud = normalizar(pedida);
    const contexto = await this.cargador.cargar(operador, solicitud, { bloquear: opciones.bloquearFactura });
    const avisoDelDestino = await revisarDestino(this.dependencias.destinos, operador, {
      solicitud,
      exigir: opciones.exigirDestino,
    });
    const periodo = await this.periodos.revisar(operador, { solicitud, ...contexto }, opciones.bloquearPeriodo);
    const conversion = await this.moneda.resolver(operador, solicitud);
    const resuelto = await this.resolver(solicitud, { contexto, opciones, conversion, operador });
    const documento = armarDocumento(operador, solicitud, { contexto, ...resuelto });
    const calculo = { solicitud, contexto, resuelto, declarado: periodo.declarado };
    const avisos = await this.avisosDelCalculo(operador, calculo);
    return {
      ...datosPorCompletar(contexto, resuelto),
      documento,
      avisos: [...avisos, ...periodo.avisos, ...avisoDelDestino, ...conversion.avisos],
    };
  }

  /** Los del documento: sin el genérico del período si se sabe que se declaró, y con el mes cerrado si lo está. */
  private avisosDelCalculo(
    operador: Operador,
    datos: {
      solicitud: SolicitudDeDocumento;
      contexto: ContextoFiscal;
      resuelto: DocumentoResuelto;
      declarado: boolean;
    },
  ): Promise<string[]> {
    const { solicitud, contexto, resuelto, declarado } = datos;
    const propios = avisosDelDocumento(solicitud, contexto, resuelto);
    const avisos = declarado ? sinElAvisoGenerico(propios) : propios;
    return conElMesCerrado(this.dependencias.periodosContables, operador, { solicitud, avisos });
  }

  /** Encabezado, líneas, factura de la nota, cálculo y retenciones, en ese orden. */
  private async resolver(
    solicitud: SolicitudDeDocumento,
    { contexto, opciones, conversion, operador }: EntornoDeResolucion,
  ): Promise<DocumentoResuelto> {
    const encabezado = resolverEncabezado(solicitud, contexto);
    const lineas = convertirLineas(await this.resolverLineas(solicitud), conversion);
    exigirOtraCausaCoherente(solicitud);
    const { factura, anterior } = await this.facturas.resolver(
      { ...solicitud, moneda: conversion.moneda, muestraEnReportesSat: encabezado.muestraEnReportesSat },
      deLaFactura(contexto),
      opciones.bloquearFactura,
    );
    exigirLaFechaDeLaFamilia(solicitud, contexto, factura);
    const calculado = calcularConTope(solicitud, contexto, { encabezado, lineas, factura, conversion });
    const anulado = await this.buscarAnulado(solicitud, encabezado);
    const { retenciones, practicada } = retencionesDelDocumento(solicitud, contexto, {
      encabezado,
      lineas,
      calculado,
      anulado,
    });
    exigirPermisoDeAjuste(retenciones, opciones.puedeAjustarRetenciones, operador);
    return { encabezado, lineas, factura, anterior, calculado, retenciones, practicada, conversion };
  }

  /** Solo una nota de crédito toma la marca de activo fijo de su factura del libro. */
  private async resolverLineas({ tipo, documentoAfectadoId, lineas, fechaEmision }: SolicitudDeDocumento) {
    const deLaFactura =
      tipo === 'nota_de_credito' && documentoAfectadoId !== null
        ? await this.dependencias.consultas.marcasDeLaFactura(documentoAfectadoId)
        : [];
    return this.lineas.resolver(lineas, fechaEmision, deLaFactura);
  }

  /** El documento anulado con la misma FEL (o NIT, tipo, serie y número) que ya retuvo algo; las notas no retienen. */
  private async buscarAnulado(solicitud: SolicitudDeDocumento, encabezado: EncabezadoResuelto) {
    if (esNota(solicitud.tipo)) return null;
    return this.dependencias.consultas.buscarAnuladoConRetenciones({
      tipo: solicitud.tipo,
      proveedorId: solicitud.proveedorId,
      muestraEnReportesSat: encabezado.muestraEnReportesSat,
      nitEmisor: encabezado.emisor.nitEmisor,
      serie: solicitud.serie,
      numero: solicitud.numero,
      autorizacionFel: solicitud.autorizacionFel,
    });
  }
}

/** Lo que falta hacerle al proveedor y a su fila de la bandeja al registrar el documento preparado. */
function datosPorCompletar(
  contexto: ContextoFiscal,
  resuelto: DocumentoResuelto,
): Omit<DocumentoPreparado, 'documento' | 'avisos'> {
  return {
    nitParaCompletar: resuelto.encabezado.emisor.nitParaCompletar,
    dpiParaCompletar: resuelto.encabezado.dpiParaCompletar,
    datosFiscalesPorGuardar: contexto.datosDelProveedorPorGuardar,
    cambioDeRegimenConfirmado: resuelto.encabezado.cambioDeRegimenConfirmado,
    regimenDelProveedor: contexto.datosDelProveedor.instantanea().regimenIva,
    retencionesEnCero: resuelto.practicada.enCero,
    facturaAnterior: resuelto.anterior,
    contextoDelEvento: contextoDelEventoDe(contexto, resuelto),
  };
}
