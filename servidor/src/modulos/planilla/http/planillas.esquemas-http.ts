import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_DE_PLANILLA } from '../dominio/datos-de-planilla.js';

/** Forma de lo que llega al crear una planilla ordinaria o de vacaciones; el dominio revisa el período, el grupo y las fechas. */
export const esquemaPlanilla = z.object({
  grupoDePagoId: idObligatorio(),
  tipo: z.enum(['ordinaria', 'vacaciones']).optional(),
  desde: fechaObligatoria(),
  hasta: fechaObligatoria(),
  fechaDePago: fechaOpcional(),
  mesDeSeguridadSocial: fechaOpcional(),
});

export const esquemaFechaDePago = z.object({ fechaDePago: fechaObligatoria() });

export const esquemaParamsPlanilla = z.object({ planillaId: z.uuid() });

export const esquemaConsultaDePlanillas = z.object({
  grupoDePagoId: z.uuid().optional(),
  estado: z.enum(ESTADOS_DE_PLANILLA).optional(),
  anio: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const esquemaConsultaDeSugerencia = z.object({ grupoDePagoId: z.uuid() });

/** Los motivos solo hacen falta si la planilla trae recibos bajo el mínimo o con más días sin DPI de los permitidos. */
export const esquemaAprobacion = z.object({
  motivoBajoMinimo: textoOpcional(300),
  motivoSinDocumento: textoOpcional(300),
  motivoJornadasSinRepartir: textoOpcional(300),
  motivoDiasSinAnotar: textoOpcional(300),
  motivoSinIgss: textoOpcional(300),
  motivoPrestacionDeMas: textoOpcional(300),
  motivoAsuetoPorVenir: textoOpcional(300),
  motivoDatosIncompletos: textoOpcional(300),
  motivoComision: textoOpcional(300),
});

export const esquemaAnulacion = z.object({ motivo: z.string().trim().min(1).max(300), fecha: fechaOpcional() });

export const esquemaComplementaria = z.object({ fechaDePago: fechaOpcional() });

export const esquemaParamsLinea = z.object({ planillaId: z.uuid(), reciboId: z.uuid(), lineaId: z.uuid() });

/** El monto nuevo de una línea, como texto decimal con hasta dos cifras, y por qué se cambia. */
export const esquemaAjusteDeLinea = z.object({
  monto: z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Monto inválido.'),
  motivo: z.string().trim().min(1).max(300),
  peticionDePagoAnticipado: z.string().trim().min(1).max(60).optional(),
});

export type AprobacionSolicitada = z.infer<typeof esquemaAprobacion>;
export type AnulacionSolicitada = z.infer<typeof esquemaAnulacion>;
export type ComplementariaSolicitada = z.infer<typeof esquemaComplementaria>;
export type ParamsLinea = z.infer<typeof esquemaParamsLinea>;
export type AjusteDeLineaSolicitado = z.infer<typeof esquemaAjusteDeLinea>;
export type PlanillaSolicitada = z.infer<typeof esquemaPlanilla>;
export type FechaDePagoSolicitada = z.infer<typeof esquemaFechaDePago>;
export type ParamsPlanilla = z.infer<typeof esquemaParamsPlanilla>;
export type ConsultaDePlanillas = z.infer<typeof esquemaConsultaDePlanillas>;
export type ConsultaDeSugerencia = z.infer<typeof esquemaConsultaDeSugerencia>;
