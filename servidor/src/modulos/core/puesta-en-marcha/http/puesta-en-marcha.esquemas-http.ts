import { z } from 'zod';

export const esquemaAvanceDePuestaEnMarcha = z.object({
  pasos: z.array(z.object({ clave: z.string(), hecho: z.boolean().nullable() })),
});
