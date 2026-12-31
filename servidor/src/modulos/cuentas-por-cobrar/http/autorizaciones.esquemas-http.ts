import { cuerpoDeLaDevolucionDeVenta } from './devoluciones-de-venta.esquemas-http.js';
import { esquemaAnularVenta } from './ventas.esquemas-http.js';
import { esquemaCorregirDeposito } from './depositos-de-efectivo.esquemas-http.js';
import { z } from 'zod';
import { decimalOpcional, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaCobroDirectoPorAutorizar } from './cobros.esquemas-http.js';
import { esquemaRegistrarDevolucion } from './saldos.esquemas-http.js';
import { esquemaSalidaConVencidos } from './lotes-vencidos.esquemas-http.js';
import { ACCIONES_SOLICITABLES, REGLAS_DE_ACCION } from '../dominio/acciones-autorizables.js';

/** Forma de lo que llega al pedir la autorización de otra persona; los permisos los revisa el caso de uso. */
export const esquemaSolicitarAutorizacion = z.object({
  cajaId: z.uuid(),
  accion: z.enum(ACCIONES_SOLICITABLES),
  usuario: textoObligatorio(60),
  contrasena: z.string().min(1, 'Campo obligatorio.').max(200),
  monto: decimalOpcional(2),
  hashDeOperacion: z
    .string()
    .regex(/^[0-9a-f]{64}$/, 'Debe ser un sha-256 en hexadecimal.')
    .nullish()
    .transform((valor) => valor ?? null),
  fondoInicial: decimalOpcional(2),
  delPasado: z.boolean().optional(),
  vencidos: esquemaSalidaConVencidos.optional(),
  devolucion: esquemaRegistrarDevolucion.omit({ autorizacionId: true }).optional(),
  cobroDirecto: esquemaCobroDirectoPorAutorizar.optional(),
  rebajaDeVenta: z.object({ ventaId: z.uuid() }).optional(),
  devolucionDeVenta: cuerpoDeLaDevolucionDeVenta
    .omit({ autorizacionId: true, autorizacionDeAceptacionId: true })
    .extend({ ventaId: z.uuid(), clienteDelSaldoId: z.uuid().nullish() })
    .optional(),
  correccionDeDeposito: esquemaCorregirDeposito
    .omit({ autorizacionId: true })
    .extend({ depositoId: z.uuid() })
    .optional(),
  anulacionDeVenta: esquemaAnularVenta
    .pick({ motivo: true, mercaderia: true, devolucion: true, causa: true, fechaDeAnulacionSat: true })
    .extend({ ventaId: z.uuid() })
    .optional(),
});

export type SolicitarAutorizacionSolicitado = z.infer<typeof esquemaSolicitarAutorizacion>;

/** Solo se pregunta por lo que admite autoaprobación: lo demás siempre es de otra persona. */
export const esquemaQuienAutoriza = z.object({
  cajaId: z.uuid(),
  accion: z
    .enum(ACCIONES_SOLICITABLES)
    .refine((accion) => !REGLAS_DE_ACCION[accion].soloOtraPersona, 'Esta operación siempre la autoriza otra persona.'),
});

export type QuienAutorizaPreguntado = z.infer<typeof esquemaQuienAutoriza>;
