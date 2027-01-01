import { COMISION_POR } from '../dominio/comision-de-novedad.js';
import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { TOPE_DE_NOVEDADES_POR_LOTE } from '../aplicacion/dto/novedad.dto.js';
import { CLASES_QUE_SE_ESCRIBEN, MOTIVOS_DE_AUSENCIA, MOTIVOS_QUE_JUSTIFICAN } from '../dominio/datos-de-novedad.js';

/** Forma de una novedad; los topes (días, horas, concepto, condición vigente) los revisa el dominio. */
const esquemaNovedad = z.object({
  trabajadorId: idObligatorio(),
  fecha: fechaObligatoria(),
  clase: z.enum(CLASES_QUE_SE_ESCRIBEN),
  motivoDeAusencia: z.enum(MOTIVOS_DE_AUSENCIA).nullish(),
  conceptoId: idOpcional(),
  cantidad: decimalOpcional(2),
  monto: decimalOpcional(2),
  observaciones: textoOpcional(300),
  periodoDePrestacion: fechaOpcional(),
  comision: z
    .object({
      bruta: z.string().trim().max(15),
      devoluciones: z.string().trim().max(15).default('0'),
      netaPorContrato: z.boolean().default(false),
      ganadaEn: z.string().trim().max(7).nullable().default(null),
      ganadaDesde: fechaOpcional(),
      ganadaHasta: fechaOpcional(),
      diasTrabajados: decimalOpcional(2),
      por: z.enum(COMISION_POR).default('venta'),
    })
    .nullish(),
  producido: z.object({ conceptoId: z.uuid(), cantidad: z.string().trim().max(12) }).nullish(),
  // El precio lo copia solo El día de la cuadrilla: quien lo mande aquí recibe un rechazo, no un silencio.
  precio: z.never({ error: 'El precio no se escribe en «Novedades».' }).optional(),
});

/** Un lote de novedades, para la grilla de la planilla y para el celular del campo. Todo o nada. */
export const esquemaLoteDeNovedades = z.object({
  novedades: z.array(esquemaNovedad).min(1).max(TOPE_DE_NOVEDADES_POR_LOTE),
});

/** El lote del celular: con una clave de idempotencia, un reintento tras un corte de red no repite lo ya guardado. */
export const esquemaLoteDeCampo = esquemaLoteDeNovedades.extend({ claveDeIdempotencia: z.uuid().optional() });

/** Con qué se justifica una falta; la clave evita repetirlo si se reintenta tras un corte de red. */
export const esquemaJustificacion = z.object({
  motivo: z.enum(MOTIVOS_QUE_JUSTIFICAN),
  claveDeIdempotencia: z.uuid().optional(),
});

export const esquemaParamsNovedad = z.object({ novedadId: z.uuid() });

export const esquemaConsultaDeNovedades = z.object({
  trabajadorId: z.uuid().optional(),
  grupoDePagoId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  motivo: z.literal('vacaciones').optional(),
  /** Solo lo que dura hasta esta fecha o más: con `hasta`, lo que se cruza con un período. */
  terminaDesde: fechaObligatoria().optional(),
  /** Solo lo registrado hasta ese momento: lo que alcanzó a ver una planilla calculada entonces. */
  registradasHasta: z.iso.datetime().optional(),
});

export type LoteDeNovedadesSolicitado = z.infer<typeof esquemaLoteDeNovedades>;
export type LoteDeCampoSolicitado = z.infer<typeof esquemaLoteDeCampo>;
export type JustificacionSolicitada = z.infer<typeof esquemaJustificacion>;
export type ParamsNovedad = z.infer<typeof esquemaParamsNovedad>;
export type ConsultaDeNovedades = z.infer<typeof esquemaConsultaDeNovedades>;
