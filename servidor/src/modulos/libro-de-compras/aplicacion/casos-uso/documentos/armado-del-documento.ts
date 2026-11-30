import { DESTINO_DE_VISTA_PREVIA } from '../../../dominio/destinos-de-documento.js';
import { MONEDA_BASE } from '../../../../core/monedas/dominio/moneda.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fijarRetenciones } from '../../../dominio/ajuste-de-retenciones.js';
import { calcularDocumento, type DocumentoCalculado } from '../../../dominio/calculo-de-documento.js';
import { calcularRetenciones } from '../../../dominio/calculador-de-retenciones.js';
import type { DocumentoDeCompra, RetencionDeDocumento } from '../../../dominio/documento-de-compra.js';
import { toleranciaDeIvaEnCentavos } from '../../../dominio/reparto-de-iva.js';
import { primerDiaDelMes } from '../../../dominio/periodo-del-libro.js';
import {
  aplicarRetencionPracticada,
  type DocumentoAnuladoConRetenciones,
  type RetencionesConPracticada,
} from '../../../dominio/retencion-practicada.js';
import type { SolicitudDeDocumento } from '../../dto/solicitud-de-documento.js';
import type { FacturaParaNota } from '../../puertos/puertos-de-documentos.js';
import type { ContextoFiscal } from './cargador-de-contexto-fiscal.js';
import type { EncabezadoResuelto } from './encabezado-del-documento.js';
import type { FacturaAnteriorResuelta } from './resolutor-de-factura-anterior.js';
import type { LineasResueltas } from './resolutor-de-lineas.js';
import type { ConversionDelDocumento } from './resolutor-de-moneda.js';

/** Todo lo que se resolvió y calculó de un documento, antes de armarlo. */
export interface DocumentoResuelto {
  encabezado: EncabezadoResuelto;
  lineas: LineasResueltas;
  factura: FacturaParaNota | null;
  /** La factura del sistema anterior que corrige la nota, si es el caso (`factura` es su presentación). */
  anterior: FacturaAnteriorResuelta | null;
  calculado: DocumentoCalculado;
  retenciones: RetencionDeDocumento[];
  /** Lo que el sistema dejó en cero por una retención ya practicada en un documento anulado, y su aviso. */
  practicada: Pick<RetencionesConPracticada, 'enCero' | 'avisos'>;
  /** La moneda del documento y el tipo con que se pasó a quetzales. */
  conversion: ConversionDelDocumento;
}

/** Lo que el cálculo necesita saber del régimen de la empresa: solo dos booleanos. */
const regimenDeLaEmpresa = (contexto: ContextoFiscal) => ({
  empresaConCreditoFiscal: contexto.datosDeLaEmpresa.daCreditoFiscal(),
  empresaConIsrSobreUtilidades: contexto.datosDeLaEmpresa.tieneIsrSobreUtilidades(),
});

/** El IVA que dice la FEL viene en la moneda de la factura: se pasa a quetzales con el tipo del documento (V-2). */
function ivaDeLaFelEnQuetzales(iva: string | null, conversion: ConversionDelDocumento): number | null {
  if (iva === null) return null;
  const centavos = aCentavos(iva);
  return conversion.tipo ? conversion.tipo.aQuetzales(centavos) : centavos;
}

/**
 * Lo que puede apartarse el IVA de la FEL: el redondeo lo hizo el proveedor en la moneda de la factura, así que la
 * tolerancia de esa moneda (`max(5, líneas)` centavos) se pasa a quetzales con el tipo, más un centavo del redondeo.
 */
function toleranciaDeIvaEnQuetzales(lineas: number, conversion: ConversionDelDocumento): number | undefined {
  if (!conversion.tipo) return undefined;
  return conversion.tipo.aQuetzales(toleranciaDeIvaEnCentavos(lineas)) + 1;
}

/** Calcula líneas, IVA y motivo del documento con lo que ya se resolvió (reglas de `calcularDocumento`). */
export function calcularElDocumento(
  solicitud: SolicitudDeDocumento,
  contexto: ContextoFiscal,
  resuelto: Pick<DocumentoResuelto, 'encabezado' | 'lineas' | 'factura' | 'conversion'>,
): DocumentoCalculado {
  const { factura } = resuelto;
  return calcularDocumento({
    tipo: solicitud.tipo,
    muestraEnReportesSat: resuelto.encabezado.muestraEnReportesSat,
    noVinculado: solicitud.noVinculado,
    otraCausaSinCredito: solicitud.otraCausaSinCredito ?? false,
    ...regimenDeLaEmpresa(contexto),
    fechaDeEmision: solicitud.fechaEmision,
    fechaDeRecepcion: contexto.fechaDeRecepcion,
    periodo: contexto.periodo,
    lineas: resuelto.lineas.escritas,
    tasaDeIva: contexto.configuracion.tasaDeIva,
    ivaDeLaFel: ivaDeLaFelEnQuetzales(solicitud.ivaDeLaFel, resuelto.conversion),
    toleranciaDeIva: toleranciaDeIvaEnQuetzales(solicitud.lineas.length, resuelto.conversion),
    mesActual: primerDiaDelMes(contexto.hoy),
    ...(factura && datosDeLaFactura(factura)),
  });
}

/**
 * Lo que la nota necesita de su factura: su motivo, su fecha, el régimen con que se registró y lo que puede rebajar
 * (su IVA más el de sus notas de débito) y ya rebajaron las notas de crédito.
 */
const datosDeLaFactura = (factura: FacturaParaNota) => ({
  motivoDeLaFactura: factura.motivoSinCredito,
  regimenDeLaFactura: factura.regimenIvaDeLaEmpresa,
  fechaDeLaFactura: factura.fechaEmision,
  ...topeDeIva(factura),
});

/**
 * El tope del IVA se mide en quetzales solo en facturas de quetzales: en otra moneda cada documento tiene su propio
 * tipo de cambio y el IVA no se guarda en la moneda, así que el tope lo da el total en esa moneda.
 */
const topeDeIva = (factura: FacturaParaNota) =>
  (factura.moneda ?? MONEDA_BASE) === MONEDA_BASE
    ? {
        ivaDeLaFactura: factura.iva + factura.ivaDeNotasDeDebito,
        ivaRebajadoPorOtrasNotas: factura.ivaDeNotasDeCredito,
      }
    : {};

/**
 * Las retenciones que propone el sistema (en cero las ya practicadas en un documento anulado), con los ajustes del
 * usuario ya aplicados y fijadas con su fecha.
 */
export function retencionesDelDocumento(
  solicitud: SolicitudDeDocumento,
  contexto: ContextoFiscal,
  resuelto: Pick<DocumentoResuelto, 'encabezado' | 'lineas' | 'calculado'> & {
    anulado: DocumentoAnuladoConRetenciones | null;
  },
): Pick<DocumentoResuelto, 'retenciones' | 'practicada'> {
  const calculadas = calcularRetenciones({
    tipo: solicitud.tipo,
    muestraEnReportesSat: resuelto.encabezado.muestraEnReportesSat,
    documento: resuelto.calculado,
    datosDeLineas: resuelto.lineas.paraRetencion,
    empresa: contexto.datosDeLaEmpresa,
    proveedor: contexto.datosDelProveedor,
    configuracion: contexto.configuracion.retenciones,
  });
  const { propuestas, ...practicada } = aplicarRetencionPracticada(calculadas, resuelto.anulado);
  const ajustes = solicitud.ajustesDeRetenciones.map((ajuste) => ({
    regla: ajuste.regla,
    monto: aCentavos(ajuste.monto),
    motivo: ajuste.motivo,
  }));
  const fechas = { emision: solicitud.fechaEmision, recepcion: contexto.fechaDeRecepcion };
  return { retenciones: fijarRetenciones(propuestas, ajustes, fechas), practicada };
}

type EncabezadoDeDocumento = Omit<
  DocumentoDeCompra,
  'totales' | 'lineas' | 'retenciones' | keyof ReturnType<typeof monedaDelDocumento>
>;
type DatosDelEncabezado = { contexto: ContextoFiscal } & Pick<
  DocumentoResuelto,
  'encabezado' | 'calculado' | 'anterior'
>;
type Identidad = Pick<
  EncabezadoDeDocumento,
  | 'id'
  | 'empresaId'
  | 'tipo'
  | 'tipoDte'
  | 'proveedorId'
  | 'nitEmisor'
  | 'nombreEmisor'
  | 'nitReceptor'
  | 'serie'
  | 'numero'
>;

/** Quién emite, a quién y qué número lleva. */
function identidadDelDocumento(
  operador: Operador,
  solicitud: SolicitudDeDocumento,
  { contexto, encabezado }: DatosDelEncabezado,
): Identidad {
  return {
    id: crypto.randomUUID(),
    empresaId: operador.empresaId,
    tipo: solicitud.tipo,
    tipoDte: solicitud.tipoDte,
    proveedorId: contexto.proveedor.id,
    nitEmisor: encabezado.emisor.nitEmisor,
    nombreEmisor: contexto.proveedor.nombre,
    nitReceptor: encabezado.nitReceptor,
    serie: solicitud.serie,
    numero: solicitud.numero,
  };
}

/** Fechas, casilla SAT, motivos, factura afectada y destino. */
function condicionesDelDocumento(
  solicitud: SolicitudDeDocumento,
  { contexto, encabezado, calculado, anterior }: DatosDelEncabezado,
): Omit<EncabezadoDeDocumento, keyof Identidad> {
  return {
    autorizacionFel: solicitud.autorizacionFel,
    fechaEmision: solicitud.fechaEmision,
    fechaRecepcion: contexto.fechaDeRecepcion,
    periodo: contexto.periodo,
    muestraEnReportesSat: encabezado.muestraEnReportesSat,
    motivoFueraDelLibro: solicitud.motivoFueraDelLibro,
    motivoSinCredito: calculado.motivoSinCredito,
    regimenIvaDeLaEmpresa: contexto.datosDeLaEmpresa.instantanea().regimenIva,
    documentoAfectadoId: solicitud.documentoAfectadoId,
    facturaAnterior: anterior?.guardada ?? null,
    claseDeCargo: solicitud.tipo === 'nota_de_debito' ? (solicitud.claseDeCargo ?? null) : null,
    destino: solicitud.destino ?? DESTINO_DE_VISTA_PREVIA,
    observaciones: solicitud.observaciones,
  };
}

/** La moneda del documento y su total en ella (en quetzales, igual al total fiscal). */
function monedaDelDocumento({ conversion, lineas }: Pick<DocumentoResuelto, 'conversion' | 'lineas'>) {
  return {
    moneda: conversion.moneda,
    tipoDeCambio: conversion.tipoDeCambio,
    fechaDelTipoDeCambio: conversion.fechaDelTipoDeCambio,
    totalEnMoneda: lineas.totalesEnMoneda.reduce((suma, total) => suma + total, 0),
  };
}

/** Junta lo resuelto y calculado en el documento que se guarda: encabezado, totales, líneas y retenciones. */
export function armarDocumento(
  operador: Operador,
  solicitud: SolicitudDeDocumento,
  datos: { contexto: ContextoFiscal } & DocumentoResuelto,
): DocumentoDeCompra {
  const { lineas, calculado, retenciones } = datos;
  return {
    ...identidadDelDocumento(operador, solicitud, datos),
    ...condicionesDelDocumento(solicitud, datos),
    ...monedaDelDocumento(datos),
    totales: calculado.totales,
    lineas: lineas.descripciones.map((descripcion, indice) => ({
      ...descripcion,
      ...calculado.lineas[indice]!,
      totalEnMoneda: lineas.totalesEnMoneda[indice]!,
    })),
    retenciones,
  };
}
