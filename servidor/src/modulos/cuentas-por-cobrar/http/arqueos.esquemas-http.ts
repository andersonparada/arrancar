import { z } from 'zod';
import {
  decimalObligatorio,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Lo que cuenta la persona; las denominaciones, los totales y la diferencia los revisa y recalcula el servidor. */
export const esquemaRegistrarArqueo = z.object({
  clase: z.enum(['parcial', 'de_cierre']),
  conteo: z.array(z.object({ denominacion: decimalObligatorio(2), cantidad: z.number().int() })).max(40),
  cheques: z
    .array(z.object({ numero: textoObligatorio(30), banco: textoObligatorio(60), monto: decimalObligatorio(2) }))
    .max(200)
    .default([]),
  otrosMedios: z
    .array(z.object({ medioId: idObligatorio(), monto: decimalObligatorio(2) }))
    .max(20)
    .default([]),
  motivoDeDiferencia: textoOpcional(300),
});

export const esquemaAnularArqueo = z.object({ motivo: textoObligatorio(300), autorizacionId: idOpcional() });
export const esquemaFiltroDeArqueos = z.object({ turnoId: z.uuid().optional(), cajaId: z.uuid().optional() });
export const esquemaParamsArqueo = z.object({ arqueoId: z.uuid() });
export const esquemaParamsTurnoDeArqueo = z.object({ turnoId: z.uuid() });
export const esquemaReabrirTurno = z.object({ motivo: textoObligatorio(300) });

export type RegistrarArqueoSolicitado = z.infer<typeof esquemaRegistrarArqueo>;
export type AnularArqueoSolicitado = z.infer<typeof esquemaAnularArqueo>;
export type FiltroDeArqueosSolicitado = z.infer<typeof esquemaFiltroDeArqueos>;
export type ParamsArqueo = z.infer<typeof esquemaParamsArqueo>;
export type ParamsTurnoDeArqueo = z.infer<typeof esquemaParamsTurnoDeArqueo>;
export type ReabrirTurnoSolicitado = z.infer<typeof esquemaReabrirTurno>;
