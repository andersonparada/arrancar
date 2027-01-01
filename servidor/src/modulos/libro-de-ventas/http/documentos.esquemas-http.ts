import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  autorizacionFelOpcional,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { camposDeLasVentasCubiertas, exigirVentasDeLaLiga } from '../../core/compartido/http/ventas-de-la-liga.js';
import { CAUSAS_DE_ANULACION_A_MANO } from '../dominio/baja-de-documento.js';
import { CLASES_FISCALES } from '../dominio/calculo-de-lineas.js';
import { DESTINOS_DE_DOCUMENTO } from '../dominio/destino-del-documento.js';
import { CLASES_DE_LIQUIDACION, MOTIVOS_SIN_CONTRAPRESTACION } from '../dominio/liquidacion/clases-de-liquidacion.js';
import { TIPOS_DE_IDENTIFICACION } from '../dominio/receptor.js';
import { TIPOS_DE_DOCUMENTO, TIPOS_DTE } from '../dominio/tipos-de-documento.js';

const MAXIMO_DE_LINEAS = 200;
const MAXIMO_DE_LIQUIDACIONES = 20;
const LIMITE_POR_OMISION = 50;
const LIMITE_MAXIMO = 200;

const esquemaLinea = z.object({
  conceptoDeIngresoId: idObligatorio(),
  tipo: opcionOpcional(['bien', 'servicio']),
  claseFiscal: opcionOpcional(CLASES_FISCALES),
  descripcion: textoOpcional(300),
  total: decimalObligatorio(2),
  otrosImpuestos: decimalOpcional(2),
});

/** Una fila de la liquidación de un documento sin destino (§24.10-L); el dominio revisa qué clase admite cada tipo. */
const esquemaLiquidacion = z.object({
  clase: z.enum(CLASES_DE_LIQUIDACION),
  monto: decimalObligatorio(2),
  cuentaBancariaId: idOpcional(),
  referencia: textoOpcional(100),
  motivoSinContraprestacion: opcionOpcional(MOTIVOS_SIN_CONTRAPRESTACION),
  motivo: textoOpcional(300),
});

/** La respuesta a «¿es de una venta ya anotada?»: de cuáles, o que es otra venta (VCJ-9). */
export const camposDeLaLiga = {
  ...camposDeLasVentasCubiertas,
  esOtraVenta: z.boolean().optional(),
  /** El mes del IVA y del ISR, si no es el de la emisión: cualquier día de ese mes. */
  fechaDelImpuesto: z.iso.date().nullish(),
  motivoDelImpuesto: textoOpcional(200),
};

/** La factura del sistema anterior que corrige una nota: número y fecha van juntos. */
const esquemaFacturaAnterior = z
  .object({ serie: textoOpcional(40), numero: textoObligatorio(40), fecha: fechaObligatoria() })
  .nullish()
  .transform((valor) => valor ?? null);

/** El destino pedido: uno, ninguno o que lo decida el sistema (sin dato). */
const esquemaDestino = z
  .enum([...DESTINOS_DE_DOCUMENTO, 'ninguno'])
  .nullish()
  .transform((valor) => valor ?? undefined);

/**
 * Forma de lo que llega al registrar un documento: el dinero viaja como texto y nada viene calculado. Las reglas
 * fiscales las revisa el dominio.
 */
export const esquemaDocumento = z
  .object({
    /** Familia fiscal; opcional si llega `tipoDte`, y entonces debe coincidir con él. */
    tipo: opcionOpcional(TIPOS_DE_DOCUMENTO),
    /** Código de la SAT del documento; obligatorio si tiene FEL. */
    tipoDte: opcionOpcional(TIPOS_DTE),
    clienteId: idOpcional(),
    tipoDeIdentificacion: opcionOpcional(TIPOS_DE_IDENTIFICACION),
    nitReceptor: textoOpcional(30),
    nombreReceptor: textoOpcional(200),
    serie: textoOpcional(40),
    numero: textoObligatorio(40),
    autorizacionFel: autorizacionFelOpcional(),
    localidadId: idOpcional(),
    fechaEmision: fechaObligatoria(),
    documentoAfectadoId: idOpcional(),
    facturaAnterior: esquemaFacturaAnterior,
    destino: esquemaDestino,
    ivaDelDte: decimalOpcional(2),
    observaciones: textoOpcional(500),
    lineas: z.array(esquemaLinea).min(1).max(MAXIMO_DE_LINEAS),
    /** Confirma un tipo de factura que no es el del régimen del mes. */
    tipoConfirmado: z.boolean().optional(),
    /** Solo en un documento sin destino; sin dato, queda sin liquidar. */
    liquidacion: z.array(esquemaLiquidacion).max(MAXIMO_DE_LIQUIDACIONES).nullish(),
    /** Confirmación expresa de la factura especial de una persona jurídica (§24.10-L2). */
    confirmar: z.object({ motivo: z.string().trim().min(1, 'Campo obligatorio.').max(300) }).nullish(),
    ...camposDeLaLiga,
  })
  .superRefine(exigirVentasDeLaLiga);

export const esquemaVentasPorLigar = z.object({
  clienteId: z.uuid().optional(),
  fecha: z.iso.date().optional(),
  /** Con un día, trae además sus ventas para la factura del día. */
  dia: z.iso.date().optional(),
  /** El establecimiento de la factura: sin él, las ventas del día de todos. */
  localidadId: z.uuid().optional(),
});
export type VentasPorLigarSolicitadas = z.infer<typeof esquemaVentasPorLigar>;

export const esquemaParamsDeDocumento = z.object({ documentoId: z.uuid() });

/**
 * Filtros y página de la lista. `periodo` es cualquier fecha del mes del libro; `estado` es `vigente` por omisión
 * (oculta los anulados), `anulado` o `todos`; `pagina` empieza en 1 y `limite` es de 50 por omisión (máximo 200).
 */
export const esquemaFiltroDeDocumentos = z.object({
  periodo: z.iso.date().optional(),
  clienteId: z.uuid().optional(),
  /** Solo los de consumidor final (sin cliente); no se combina con `clienteId`. */
  sinCliente: z.stringbool().optional(),
  tipo: opcionObligatoria(TIPOS_DE_DOCUMENTO).optional(),
  estado: z.enum(['vigente', 'anulado', 'todos']).default('vigente'),
  destino: z.enum([...DESTINOS_DE_DOCUMENTO, 'ninguno']).optional(),
  texto: z.string().trim().max(100).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(LIMITE_MAXIMO).default(LIMITE_POR_OMISION),
});

/** Anular exige la causa (de una lista) y el motivo; el dominio revisa que el motivo no pase de 300 caracteres. */
export const esquemaAnulacionDeDocumento = z.object({
  causa: z.enum(CAUSAS_DE_ANULACION_A_MANO),
  motivo: z.string().trim().min(1, 'Campo obligatorio.'),
  /** La fecha en que la SAT anuló el DTE: obligatoria con la causa `fel_anulada_en_la_sat` (el dominio lo exige) y sin efecto con las otras. */
  fechaDeAnulacion: z.iso.date().nullish(),
  /** Qué hacer con lo recibido de contado: devolverlo o dejarlo como saldo a favor del cliente. */
  liquidacion: z
    .object({
      destinoDelDinero: z.enum(['devolver', 'saldo_a_favor']),
      cuentaBancariaId: idOpcional(),
      referencia: textoOpcional(100),
    })
    .nullish(),
});

/** Reflejar la anulación de la SAT: el motivo es opcional (por omisión, «Anulado por el emisor en la SAT»). */
export const esquemaReflejoDeAnulacion = z.object({ motivo: textoOpcional(300) });
export type ReflejoDeAnulacionSolicitado = z.output<typeof esquemaReflejoDeAnulacion>;

/** La fecha de emisión por la que se preguntan los tipos de factura. */
export const esquemaFechaDeTipos = z.object({ fecha: z.iso.date() });

export type DocumentoSolicitado = z.output<typeof esquemaDocumento>;
export type ParamsDeDocumento = z.infer<typeof esquemaParamsDeDocumento>;
export type FiltroDeDocumentosSolicitado = z.output<typeof esquemaFiltroDeDocumentos>;
export type AnulacionDeDocumentoSolicitada = z.infer<typeof esquemaAnulacionDeDocumento>;
