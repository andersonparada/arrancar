import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/**
 * Forma de lo que llega al registrar o cambiar una cuenta bancaria; las reglas de negocio las revisa el dominio.
 * Los datos de tarjeta de crédito solo se mandan en una tarjeta.
 */
export const esquemaCuentaBancaria = z.object({
  nombre: textoObligatorio(150),
  bancoId: idObligatorio(),
  numero: textoObligatorio(150),
  tipo: opcionObligatoria(['monetaria', 'ahorro', 'tarjeta_de_credito']),
  limiteDeCredito: decimalOpcional(2),
  diaDeCorte: enteroOpcional(),
  diasParaPagar: enteroOpcional(),
  ultimos4: textoOpcional(4),
  tarjetaPrincipalId: idOpcional(),
  observaciones: textoOpcional(2000),
  /** Sin moneda, quetzales; al corregir, sin moneda se conserva la que tiene. */
  moneda: z.preprocess(
    (valor) => (valor === null || (typeof valor === 'string' && valor.trim() === '') ? undefined : valor),
    z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/, 'La moneda es un código de tres letras.')
      .transform((codigo) => codigo.toUpperCase())
      .optional(),
  ),
  activo: z.boolean().default(true),
});

export const esquemaParamsCuentaBancaria = z.object({ cuentaBancariaId: z.uuid() });

export type CuentaBancariaSolicitado = z.infer<typeof esquemaCuentaBancaria>;
export type ParamsCuentaBancaria = z.infer<typeof esquemaParamsCuentaBancaria>;
