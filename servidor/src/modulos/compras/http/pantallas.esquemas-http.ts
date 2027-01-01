import { z } from 'zod';

export const esquemaProveedor = z.object({ proveedorId: z.uuid() });

/** Los destinatarios son registros del proveedor, nunca direcciones escritas. */
export const esquemaCorreo = z.object({
  destinatarios: z
    .array(z.object({ origen: z.enum(['tercero', 'contacto']), origenId: z.uuid() }))
    .min(1, 'Escoja a quién enviarlo.')
    .max(10, 'No puede ir a más de 10 destinatarios.'),
});

export type ProveedorSolicitado = z.infer<typeof esquemaProveedor>;
export type CorreoSolicitado = z.infer<typeof esquemaCorreo>;
