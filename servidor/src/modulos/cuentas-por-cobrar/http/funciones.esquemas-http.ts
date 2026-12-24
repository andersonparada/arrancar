import { z } from 'zod';
import { decimalObligatorio, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

const LARGO_MAXIMO_DEL_MOTIVO = 500;

const valorSinSigno = decimalObligatorio(2).refine(
  (valor) => !valor.startsWith('-'),
  'El valor no puede ser negativo.',
);

/** Otra persona con el permiso, que se identifica en el momento: no abre sesión. */
export const esquemaSegundaPersona = z.object({
  usuario: z.string().trim().min(1, 'Escriba el usuario.').max(60),
  contrasena: z.string().min(1, 'Escriba la contraseña.').max(200),
});

/** Cuatro interruptores, el motivo (obligatorio, queda en la auditoría) y, si hace falta, el conteo y la segunda persona. */
export const esquemaCambioDeFunciones = z.object({
  caja: z.boolean(),
  credito: z.boolean(),
  cartera: z.boolean(),
  controlDeExistencias: z.boolean(),
  motivo: textoObligatorio(LARGO_MAXIMO_DEL_MOTIVO),
  conteo: z.object({ valor: valorSinSigno }).optional(),
  segundaPersona: esquemaSegundaPersona.optional(),
});

export type CambioDeFuncionesSolicitado = z.infer<typeof esquemaCambioDeFunciones>;
