import { z } from 'zod';
import { decimalObligatorio, idOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al abrir un turno; las reglas de negocio las revisa el dominio. */
export const esquemaAbrirTurno = z.object({
  cajaId: z.uuid(),
  fondoInicial: decimalObligatorio(2),
  responsableId: idOpcional(),
  autorizacionId: idOpcional(),
});

export const esquemaFiltroDeTurnos = z.object({
  cajaId: z.uuid().optional(),
  estado: z.enum(['abierto', 'cerrado']).optional(),
});

export const esquemaParamsTurno = z.object({ turnoId: z.uuid() });

export type AbrirTurnoSolicitado = z.infer<typeof esquemaAbrirTurno>;
export type FiltroDeTurnosSolicitado = z.infer<typeof esquemaFiltroDeTurnos>;
export type ParamsTurno = z.infer<typeof esquemaParamsTurno>;
