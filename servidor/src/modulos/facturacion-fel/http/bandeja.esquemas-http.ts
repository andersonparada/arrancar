import { z } from 'zod';
import { ESTADOS_DE_SOLICITUD } from '../dominio/solicitud/estados.js';

const motivo = z.string().trim().min(5, 'Explique un poco más.').max(300).nullish();

export const esquemaConsultaDeBandeja = z.object({ estado: z.enum(ESTADOS_DE_SOLICITUD).optional() });

export const esquemaParamsSolicitud = z.object({ solicitudId: z.uuid() });

export const esquemaReenvio = z.object({ motivo });

export const esquemaMesDeclarado = z.object({
  motivo: z.string().trim().min(5, 'Explique un poco más.').max(300),
});

/** El XML viaja en base64: se guardan los bytes tal como salieron del portal. */
export const esquemaXmlSubido = z.object({ xml: z.base64().max(1_400_000, 'El XML pesa más de 1 MB.'), motivo });
