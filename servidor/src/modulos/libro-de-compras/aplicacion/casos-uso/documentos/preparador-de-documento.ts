import type { ContextoDelEventoDeRegistro } from '../../../dominio/datos-del-evento-de-registro.js';
import { contextoDelEventoDe } from './contexto-del-evento.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { retencionesAjustadas } from '../../../dominio/ajuste-de-retenciones.js';
import type {
  DatosFiscalesDeProveedor,
  RegimenDeIvaDeProveedor,
} from '../../../dominio/datos-fiscales-de-proveedor.js';
import type { DestinoDeDocumento } from '../../../dominio/destinos-de-documento.js';
import {
  normalizarSerieONumero,
  type DocumentoDeCompra,
  type RetencionDeDocumento,
} from '../../../dominio/documento-de-compra.js';
import { DestinoNoDisponible } from '../../../dominio/errores-de-documento.js';
import { exigirFechaDeLaFamilia, resolverTipoDeDocumento } from '../../../dominio/familia-del-documento.js';
import { AVISO_DE_PERIODO_PASADO } from '../../../dominio/periodo-del-libro.js';
import { esNota } from '../../../dominio/tipos-de-documento.js';
import { exigirOtraCausaCoherente } from '../../../dominio/otra-causa-sin-credito.js';
import { exigirQueLaNotaNoSupereLaFactura } from '../../../dominio/tope-de-notas.js';
import type { PropuestaEnCero } from '../../../dominio/retencion-practicada.js';
import type { SolicitudDeDocumento, SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';
import type {
  CatalogosParaDocumentos,
  ConsultasDeDocumentos,
  DestinosDeDocumentos,
  FacturaParaNota,
} from '../../puertos/puertos-de-documentos.js';
import type { RepositorioDeFacturasAnteriores } from '../../puertos/puertos-de-facturas-anteriores.js';
import {
  armarDocumento,
  calcularElDocumento,
  retencionesDelDocumento,
  type DocumentoResuelto,
} from './armado-del-documento.js';
import type { DocumentoCalculado } from '../../../dominio/calculo-de-documento.js';
import { avisosDelDocumento } from './avisos-del-documento.js';
import {
  CargadorDeContextoFiscal,
  type ContextoFiscal,
  type DependenciasDelCargador,
} from './cargador-de-contexto-fiscal.js';
import { GuardiaDelPeriodo } from './guardia-del-periodo.js';
import { resolverEncabezado, type EncabezadoResuelto } from './encabezado-del-documento.js';
import { ResolutorDeFactura, type ContextoParaLaFactura } from './resolutor-de-factura.js';
import type { FacturaAnteriorResuelta } from './resolutor-de-factura-anterior.js';
import { ResolutorDeLineas } from './resolutor-de-lineas.js';

export interface DependenciasDelPreparador extends DependenciasDelCargador {
  catalogos: CatalogosParaDocumentos;
  consultas: ConsultasDeDocumentos;
  destinos: DestinosDeDocumentos;
  facturasAnteriores: RepositorioDeFacturasAnteriores;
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

  constructor(private readonly dependencias: DependenciasDelPreparador) {
    this.periodos = new GuardiaDelPeriodo(dependencias);
    this.cargador = new CargadorDeContextoFiscal(dependencias);
    this.lineas = new ResolutorDeLineas(dependencias.catalogos);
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
    const avisoDelDestino = await this.revisarDestino(operador, solicitud.destino, opciones.exigirDestino);
    const periodo = await this.periodos.revisar(operador, { solicitud, ...contexto }, opciones.bloquearPeriodo);
    const resuelto = await this.resolver(solicitud, contexto, opciones);
    const documento = armarDocumento(operador, solicitud, { contexto, ...resuelto });
    const avisos = avisosDelDocumento(solicitud, contexto, resuelto);
    return {
      documento,
      avisos: [...(periodo.declarado ? sinElAvisoGenerico(avisos) : avisos), ...periodo.avisos, ...avisoDelDestino],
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

  /** Encabezado, líneas, factura de la nota, cálculo y retenciones, en ese orden. */
  private async resolver(
    solicitud: SolicitudDeDocumento,
    contexto: ContextoFiscal,
    opciones: OpcionesDePreparacion,
  ): Promise<DocumentoResuelto> {
    const encabezado = resolverEncabezado(solicitud, contexto);
    const lineas = await this.lineas.resolver(solicitud.lineas, solicitud.fechaEmision);
    exigirOtraCausaCoherente(solicitud);
    const { factura, anterior } = await this.facturas.resolver(
      { ...solicitud, muestraEnReportesSat: encabezado.muestraEnReportesSat },
      deLaFactura(contexto),
      opciones.bloquearFactura,
    );
    exigirLaFechaDeLaFamilia(solicitud, contexto, factura);
    const calculado = calcularConTope(solicitud, contexto, { encabezado, lineas, factura });
    const anulado = await this.buscarAnulado(solicitud, encabezado);
    const { retenciones, practicada } = retencionesDelDocumento(solicitud, contexto, {
      encabezado,
      lineas,
      calculado,
      anulado,
    });
    exigirPermisoDeAjuste(retenciones, opciones);
    return { encabezado, lineas, factura, anterior, calculado, retenciones, practicada };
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

  /** Registrar exige el destino activo; la vista previa sin destino no dice nada y con uno inactivo avisa. */
  private async revisarDestino(
    operador: Operador,
    destino: DestinoDeDocumento | null,
    exigir: boolean,
  ): Promise<string[]> {
    if (destino === null && !exigir) return [];
    const activos = await this.dependencias.destinos.activos(operador);
    if (destino !== null && activos.includes(destino)) return [];
    if (exigir || destino === null) throw new DestinoNoDisponible(destino ?? 'sin elegir');
    return [new DestinoNoDisponible(destino).message];
  }
}

/**
 * Resuelve la familia y el código de la SAT, y deja la serie y el número en mayúsculas y sin espacios, como los guarda
 * la tabla; la serie vacía es ninguna.
 */
function normalizar(solicitud: SolicitudSinResolver): SolicitudDeDocumento {
  const serie = solicitud.serie ? normalizarSerieONumero(solicitud.serie) : '';
  const tipo = resolverTipoDeDocumento(solicitud);
  return { ...solicitud, ...tipo, serie: serie || null, numero: normalizarSerieONumero(solicitud.numero) };
}

/** Calcula el documento y, si es una nota de crédito, revisa que no pase del total de su factura. */
function calcularConTope(
  solicitud: SolicitudDeDocumento,
  contexto: ContextoFiscal,
  resuelto: Pick<DocumentoResuelto, 'encabezado' | 'lineas' | 'factura'>,
): DocumentoCalculado {
  const calculado = calcularElDocumento(solicitud, contexto, resuelto);
  const { factura } = resuelto;
  if (factura && esNota(solicitud.tipo)) {
    exigirQueLaNotaNoSupereLaFactura(factura, { tipo: solicitud.tipo, total: calculado.totales.total });
  }
  return calculado;
}

/** Lo del contexto fiscal que hace falta para ubicar una factura del sistema anterior. */
const deLaFactura = (contexto: ContextoFiscal): ContextoParaLaFactura => ({
  fechaDeRecepcion: contexto.fechaDeRecepcion,
  fechaDeInicio: contexto.fechaDeInicio,
  regimenDeLaEmpresa: contexto.datosDeLaEmpresa.instantanea().regimenIva,
});

/** El documento se mide con su fecha; la nota de crédito, con la familia y la fecha de su factura. */
function exigirLaFechaDeLaFamilia(
  solicitud: SolicitudDeDocumento,
  contexto: ContextoFiscal,
  factura: FacturaParaNota | null,
): void {
  const medido = factura
    ? { tipo: factura.tipo, fechaDeEmision: factura.fechaEmision }
    : { tipo: solicitud.tipo, fechaDeEmision: solicitud.fechaEmision };
  exigirFechaDeLaFamilia(medido, contexto.configuracion.fechaDeDerogacion);
}

/** Cuando se sabe que el período sí se declaró, el aviso preciso reemplaza al de «puede estar declarado». */
const sinElAvisoGenerico = (avisos: string[]): string[] => avisos.filter((aviso) => aviso !== AVISO_DE_PERIODO_PASADO);

function exigirPermisoDeAjuste(retenciones: RetencionDeDocumento[], opciones: OpcionesDePreparacion): void {
  if (retencionesAjustadas(retenciones).length > 0 && !opciones.puedeAjustarRetenciones) {
    throw new AccesoDenegado('No tiene permiso para cambiar o quitar retenciones.');
  }
}
