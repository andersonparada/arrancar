import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_DOCUMENTOS_POR_CONTRASENA } from '../dominio/contrasena-del-cliente.js';
import { CLASES_DE_DOCUMENTO, ESTADOS_DE_DOCUMENTO } from '../dominio/documento-por-cobrar.js';

const LIMITE_POR_OMISION = 50;
const LIMITE_MAXIMO = 200;

export const esquemaParamsDeDocumento = z.object({ documentoId: z.uuid() });

const comoBooleano = z.enum(['true', 'false']).transform((valor) => valor === 'true');

/**
 * Filtros de la lista, todos opcionales. `estado` es uno de los estados (`vigente` por omisión) o `todos`. `soloVencidos`
 * trae los cargos con saldo ya vencidos; `conSaldo`, lo que tiene saldo; `sinContrasena`, los cargos sin contraseña del
 * cliente. `pagina` empieza en 1 y `limite` es de 50 por omisión (máximo 200).
 */
export const esquemaFiltroDeDocumentos = z.object({
  clienteId: z.uuid().optional(),
  clase: z.enum(CLASES_DE_DOCUMENTO).optional(),
  estado: z.enum([...ESTADOS_DE_DOCUMENTO, 'todos']).default('vigente'),
  soloVencidos: comoBooleano.optional(),
  conSaldo: comoBooleano.optional(),
  sinContrasena: comoBooleano.optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(LIMITE_MAXIMO).default(LIMITE_POR_OMISION),
});

export const esquemaCambioDeVencimiento = z.object({ vencimiento: fechaObligatoria() });

/** La contraseña del cliente de una o varias facturas del mismo cliente. */
export const esquemaContrasenaDelCliente = z.object({
  documentoIds: z.array(z.uuid()).min(1).max(MAXIMO_DE_DOCUMENTOS_POR_CONTRASENA),
  numero: z.string().trim().min(1, 'Escriba el número de la contraseña.').max(60),
  fecha: fechaObligatoria(),
  fechaProbableDePago: fechaObligatoria().nullish().default(null),
});

export type ParamsDeDocumento = z.infer<typeof esquemaParamsDeDocumento>;
export type FiltroDeDocumentosSolicitado = z.output<typeof esquemaFiltroDeDocumentos>;
export type CambioDeVencimientoSolicitado = z.output<typeof esquemaCambioDeVencimiento>;
export type ContrasenaSolicitada = z.output<typeof esquemaContrasenaDelCliente>;
