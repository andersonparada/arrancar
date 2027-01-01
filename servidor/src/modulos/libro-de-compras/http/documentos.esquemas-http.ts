import { esquemaRespuestaDePago, esquemaRespuestaDelDinero } from './pagos.esquemas-http.js';
import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  autorizacionFelOpcional,
  idOpcional,
  nitOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import {
  REGIMENES_DE_ISR_DE_PROVEEDOR,
  REGIMENES_DE_IVA_DE_PROVEEDOR,
} from '../dominio/datos-fiscales-de-proveedor.js';
import { DESTINOS_DE_DOCUMENTO } from '../dominio/destinos-de-documento.js';
import { MOTIVOS_FUERA_DEL_LIBRO } from '../dominio/fuera-del-libro.js';
import { CLASES_DE_CARGO } from '../dominio/reglas-de-notas-de-debito.js';
import { REGLAS_DE_RETENCION } from '../dominio/retencion-propuesta.js';
import { TIPOS_DE_DOCUMENTO, TIPOS_DTE } from '../dominio/tipos-de-documento.js';

import { esquemaFacturaAnterior } from './factura-anterior.esquemas-http.js';

const MAXIMO_DE_LINEAS = 200;

const esquemaLinea = z.object({
  conceptoId: idObligatorio(),
  descripcion: textoOpcional(300),
  tipo: opcionOpcional(['bien', 'servicio']),
  esActivoFijo: z
    .boolean()
    .nullish()
    .transform((valor) => valor ?? null),
  esInventario: z
    .boolean()
    .nullish()
    .transform((valor) => valor ?? null),
  combustibleId: idOpcional(),
  galones: decimalOpcional(3),
  total: decimalObligatorio(2),
  exento: decimalOpcional(2),
  otrosImpuestos: decimalOpcional(2),
  idpEscrito: decimalOpcional(2),
});

const esquemaAjusteDeRetencion = z.object({
  regla: opcionObligatoria(REGLAS_DE_RETENCION),
  monto: decimalObligatorio(2),
  motivo: textoOpcional(300),
});

/** Lo que el usuario contesta de un proveedor sin datos fiscales guardados (opción C). */
const esquemaDatosFiscalesDelProveedor = z
  .object({
    regimenIva: opcionOpcional(REGIMENES_DE_IVA_DE_PROVEEDOR),
    regimenIsr: opcionObligatoria(REGIMENES_DE_ISR_DE_PROVEEDOR),
    esAgenteDeRetencionIva: z.boolean(),
  })
  .nullish()
  .transform((valor) => valor ?? null);

/**
 * Forma de lo que llega al calcular o registrar un documento: el montos viaja como texto y nada viene calculado.
 * Las reglas fiscales las revisa el dominio.
 */
export const esquemaDocumento = z.object({
  /** Familia fiscal; opcional si llega `tipoDte`, y entonces debe coincidir con él. */
  tipo: opcionOpcional(TIPOS_DE_DOCUMENTO),
  /** Código de la SAT del documento; obligatorio si tiene FEL. */
  tipoDte: opcionOpcional(TIPOS_DTE),
  proveedorId: idObligatorio(),
  destino: opcionObligatoria(DESTINOS_DE_DOCUMENTO),
  nitEmisor: nitOpcional,
  serie: textoOpcional(40),
  numero: textoObligatorio(40),
  autorizacionFel: autorizacionFelOpcional(),
  /** NIT o CUI al que se emitió la FEL; el dominio lo valida y lo normaliza. */
  nitReceptor: textoOpcional(30),
  motivoFueraDelLibro: opcionOpcional(MOTIVOS_FUERA_DEL_LIBRO),
  noVinculado: z.boolean().default(false),
  fechaEmision: fechaObligatoria(),
  fechaRecepcion: fechaOpcional(),
  periodo: fechaOpcional(),
  documentoAfectadoId: idOpcional(),
  /** Una nota sobre una factura del sistema anterior lleva esto en lugar de `documentoAfectadoId`. */
  facturaAnterior: esquemaFacturaAnterior,
  /** Qué registro del destino lo recibe (el fondo de Caja chica…); no se guarda aquí, solo se pasa al destino. */
  referenciaDeDestino: idOpcional(),
  pago: esquemaRespuestaDePago.nullish(),
  dinero: esquemaRespuestaDelDinero.nullish(),
  /** Solo en facturas: no dio crédito por otra causa; exige explicarla en `observaciones`. */
  otraCausaSinCredito: z.boolean().default(false),
  /** Solo en la nota de débito; no se guarda. */
  claseDeCargo: opcionOpcional(CLASES_DE_CARGO),
  /** Código de la moneda de la factura (`USD`); ausente: quetzales. Los montos de las líneas van en esa moneda. */
  moneda: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, 'La moneda es un código de tres letras.')
    .nullish(),
  /** Confirma que se use el tipo de un día anterior porque falta el publicado para la fecha de emisión. */
  confirmarTipoAnterior: z.boolean().default(false),
  ivaDeLaFel: decimalOpcional(2),
  observaciones: textoOpcional(500),
  lineas: z.array(esquemaLinea).min(1).max(MAXIMO_DE_LINEAS),
  ajustesDeRetenciones: z.array(esquemaAjusteDeRetencion).max(10).default([]),
  datosFiscalesDelProveedor: esquemaDatosFiscalesDelProveedor,
  confirmarCambioDeRegimen: z.boolean().default(false),
});

/** Al calcular el destino es opcional y de texto libre: solo registrar lo exige (el caso de uso lo revisa). */
export const esquemaDocumentoParaCalcular = esquemaDocumento.extend({ destino: z.string().max(60).nullish() });

export const esquemaParamsDeProveedor = z.object({ proveedorId: z.uuid() });

export type DocumentoParaCalcular = z.output<typeof esquemaDocumentoParaCalcular>;
export type DocumentoSolicitado = z.output<typeof esquemaDocumento>;
export type ParamsDeProveedorDeDocumento = z.infer<typeof esquemaParamsDeProveedor>;
