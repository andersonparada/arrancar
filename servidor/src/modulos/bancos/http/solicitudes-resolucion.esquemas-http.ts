import { z } from 'zod';
import { textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** La solicitud sobre la que se actúa. */
export const esquemaDeLaSolicitud = z.object({ id: z.uuid() });

/** Rechazar y cancelar piden el motivo (hasta 300 letras; el dominio lo vuelve a revisar). */
export const esquemaDeMotivo = z.object({ motivo: textoObligatorio(300) });

export const esquemaDeReferencia = z.object({ referencia: textoObligatorio(150) });

const booleanoDeConsulta = z
  .enum(['true', 'false'])
  .transform((valor) => valor === 'true')
  .optional();

/** Los criterios de la bandeja y del reporte; lo que falte no filtra. */
const criterios = {
  estado: z.enum(['solicitada', 'aprobada', 'rechazada', 'cancelada']).optional(),
  tipo: z.enum(['cheque', 'nota_de_debito', 'transferencia']).optional(),
  cuentaBancariaId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  soloMias: booleanoDeConsulta,
  sinReferencia: booleanoDeConsulta,
};

export const esquemaDeLaBandeja = z.object({ ...criterios, pagina: z.coerce.number().int().min(1).optional() });

export const esquemaDelReporteDeSolicitudes = z.object(criterios);

export type SolicitudesDeLaBandeja = z.infer<typeof esquemaDeLaBandeja>;
export type CriteriosDelReporteDeSolicitudes = z.infer<typeof esquemaDelReporteDeSolicitudes>;
