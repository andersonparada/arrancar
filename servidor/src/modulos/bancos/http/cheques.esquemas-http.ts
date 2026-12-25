import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al emitir un cheque; las reglas de negocio las revisa el dominio. */
export const esquemaEmisionDeCheque = z.object({
  fecha: fechaObligatoria(),
  monto: decimalObligatorio(2),
  beneficiario: textoObligatorio(150),
  /** Cliente, proveedor u otro al que se le paga (CT-TER-B). */
  terceroId: z.uuid().nullable().optional(),
  noNegociable: z.boolean().default(true),
  paraAbonoEnCuenta: z.boolean().default(false),
  conceptoId: idObligatorio(),
  referencia: textoOpcional(150),
  observaciones: textoOpcional(2000),
  /** En una cuenta en moneda extranjera: confirma usar el tipo de cambio anterior al de la fecha (§4.1). */
  confirmarTipoAnterior: z.boolean().optional(),
});

/**
 * `fecha` solo aplica si el mes del cheque ya está conciliado (nota inversa); por omisión, hoy. `causa` es `manual` por
 * omisión; `extraviado` es la única otra que puede pedir el usuario (`caducidad` es del proceso de caducos e `inutilizado`
 * solo de pasar a otro formulario).
 */
export const esquemaAnulacionDeCheque = z.object({
  motivo: z.string().trim().min(1).max(500),
  fecha: z.iso.date().optional(),
  causa: z.enum(['manual', 'extraviado']).optional(),
});

/** Pasar el pago a otro formulario: el papel quedó inservible y sigue en la empresa (dos confirmaciones). */
export const esquemaCambioDeFormulario = z.object({
  chequeDestinoId: z.uuid(),
  motivo: z.string().trim().min(1, 'Escriba el motivo.').max(500),
  enCustodia: z.boolean(),
  papelConservado: z.boolean(),
});

/** Las condiciones de un cheque emitido y todavía sin imprimir. */
export const esquemaCondicionesDeCheque = z.object({ noNegociable: z.boolean(), paraAbonoEnCuenta: z.boolean() });

export const esquemaBlanqueoDeCheque = z.object({ motivo: z.string().trim().min(1).max(500) });

export const esquemaParamsCuentaBancariaDeCheques = z.object({ cuentaBancariaId: z.uuid() });
export const esquemaParamsCheque = z.object({ chequeId: z.uuid() });

/** Lo que se elige en el filtro de la lista de cheques de la empresa. */
export const esquemaFiltroDeChequesDeLaEmpresa = z.object({
  cuentaBancariaId: z.uuid().optional(),
  estado: z.enum(['emitido', 'anulado']).optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
});

export type EmisionDeChequeSolicitada = z.infer<typeof esquemaEmisionDeCheque>;
export type SolicitudDeAnulacionDeCheque = z.infer<typeof esquemaAnulacionDeCheque>;
export type CondicionesDeChequeSolicitadas = z.infer<typeof esquemaCondicionesDeCheque>;
export type CambioDeFormularioSolicitado = z.infer<typeof esquemaCambioDeFormulario>;
export type SolicitudDeBlanqueoDeCheque = z.infer<typeof esquemaBlanqueoDeCheque>;
export type ParamsCuentaBancariaDeCheques = z.infer<typeof esquemaParamsCuentaBancariaDeCheques>;
export type ParamsCheque = z.infer<typeof esquemaParamsCheque>;
export type FiltroDeChequesDeLaEmpresaSolicitado = z.infer<typeof esquemaFiltroDeChequesDeLaEmpresa>;
