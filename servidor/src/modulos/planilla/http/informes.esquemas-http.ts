import { z } from 'zod';
import { idOpcional, textoObligatorio, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { ASUNTOS_DE_INFORME, MEDIOS_DE_INFORME } from '../dominio/embargos/datos-de-autorizacion.js';

export const esquemaInforme = z.object({
  planillaId: idOpcional(),
  asunto: z.enum(ASUNTOS_DE_INFORME),
  fecha: z.iso.date('Escriba la fecha como AAAA-MM-DD.'),
  medio: z.enum(MEDIOS_DE_INFORME),
  acuse: textoOpcional(150),
  notas: textoOpcional(300),
});

export const esquemaAcuse = z.object({ acuse: textoObligatorio(150) });
export const esquemaAnulacionDeInforme = z.object({ motivo: textoObligatorio(300) });
export const esquemaParamsDeInformesDeOrden = z.object({ descuentoId: z.uuid() });
export const esquemaParamsDeInforme = z.object({ informeId: z.uuid() });

export type InformeSolicitado = z.infer<typeof esquemaInforme>;
export type AcuseSolicitado = z.infer<typeof esquemaAcuse>;
export type AnulacionDeInformeSolicitada = z.infer<typeof esquemaAnulacionDeInforme>;
export type ParamsDeInformesDeOrden = z.infer<typeof esquemaParamsDeInformesDeOrden>;
export type ParamsDeInforme = z.infer<typeof esquemaParamsDeInforme>;
