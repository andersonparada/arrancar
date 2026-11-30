import { z } from 'zod';

const texto = z.string().trim().min(1, 'Campo obligatorio.');

export const esquemaParamsDeDisputa = z.object({ documentoId: z.uuid() });

/** Abrir la disputa exige el motivo y dónde está la prueba de pago (el dominio revisa los 300 caracteres). */
export const esquemaAperturaDeDisputa = z.object({ motivo: texto, pruebaDePago: texto });

/** Retirar pide el motivo; aclarar, además, el documento vigente que lo aclara. */
export const esquemaRetiroDeDisputa = z.object({ motivo: texto });
export const esquemaAclaracionDeDisputa = z.object({ motivo: texto, documentoNuevoId: z.uuid() });

export type ParamsDeDisputa = z.infer<typeof esquemaParamsDeDisputa>;
export type AperturaDeDisputaSolicitada = z.infer<typeof esquemaAperturaDeDisputa>;
export type RetiroDeDisputaSolicitado = z.infer<typeof esquemaRetiroDeDisputa>;
export type AclaracionDeDisputaSolicitada = z.infer<typeof esquemaAclaracionDeDisputa>;
