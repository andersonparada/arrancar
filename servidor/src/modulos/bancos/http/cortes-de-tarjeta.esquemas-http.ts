import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const datosDelCorte = {
  fechaDeCorte: fechaObligatoria(),
  fechaLimiteDePago: fechaObligatoria(),
  /** Como lo dice el emisor: positivo = a cargo de la empresa. */
  saldoAlCorte: decimalObligatorio(2),
  pagoMinimo: decimalOpcional(2),
  pagoDeContado: decimalOpcional(2),
  observaciones: textoOpcional(500),
};

export const esquemaRegistroDeCorte = z.object({ cuentaBancariaId: idObligatorio(), ...datosDelCorte });
export const esquemaCorreccionDeCorte = z.object(datosDelCorte);
export const esquemaMotivoDeCorte = z.object({ motivo: z.string().trim().min(1).max(500) });

export const esquemaParamsCorte = z.object({ corteId: z.uuid() });
export const esquemaParamsCuentaDeCortes = z.object({ cuentaBancariaId: z.uuid() });

export type RegistroDeCorteSolicitado = z.infer<typeof esquemaRegistroDeCorte>;
export type CorreccionDeCorteSolicitada = z.infer<typeof esquemaCorreccionDeCorte>;
export type MotivoDeCorteSolicitado = z.infer<typeof esquemaMotivoDeCorte>;
export type ParamsCorte = z.infer<typeof esquemaParamsCorte>;
export type ParamsCuentaDeCortes = z.infer<typeof esquemaParamsCuentaDeCortes>;
