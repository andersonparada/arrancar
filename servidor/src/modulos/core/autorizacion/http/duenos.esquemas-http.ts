import { z } from 'zod';

const motivo = z.string().trim().min(5, 'Explique en al menos 5 caracteres.').max(300);

export const esquemaNombramiento = z.object({ usuarioId: z.uuid('Elija a la persona.'), motivo });
export const esquemaRetiro = z.object({ motivo });
export const esquemaParamsDeCuenta = z.object({ cuentaId: z.uuid() });
export const esquemaParamsDeEmpresa = z.object({ cuentaId: z.uuid(), empresaId: z.uuid() });
export const esquemaParamsDeDueno = esquemaParamsDeEmpresa.extend({ duenoId: z.uuid() });

export type NombramientoSolicitado = z.infer<typeof esquemaNombramiento>;
export type RetiroSolicitado = z.infer<typeof esquemaRetiro>;
export type ParamsDeCuenta = z.infer<typeof esquemaParamsDeCuenta>;
export type ParamsDeEmpresa = z.infer<typeof esquemaParamsDeEmpresa>;
export type ParamsDeDueno = z.infer<typeof esquemaParamsDeDueno>;
