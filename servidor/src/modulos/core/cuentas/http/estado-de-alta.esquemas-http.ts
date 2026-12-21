import { z } from 'zod';

/**
 * Estricto y solo de sí o no: un valor de configuración que se colara en la respuesta no pasa el esquema. Los textos
 * (clave, nombre, descripción) son los que declara el código de los módulos, nunca datos de una cuenta.
 */
export const esquemaEstadoDeAlta = z.strictObject({
  modulos: z.array(z.strictObject({ clave: z.string(), nombre: z.string(), activo: z.boolean() })),
  empresas: z.array(
    z.strictObject({
      empresaId: z.uuid(),
      requeridas: z.array(z.strictObject({ clave: z.string(), descripcion: z.string(), definida: z.boolean() })),
    }),
  ),
  contacto: z.strictObject({ propio: z.boolean(), general: z.boolean() }),
  instalacion: z.array(
    z.strictObject({
      clave: z.string(),
      descripcion: z.string(),
      tipo: z.enum(['pendiente', 'informativo']),
      lista: z.boolean(),
    }),
  ),
});
