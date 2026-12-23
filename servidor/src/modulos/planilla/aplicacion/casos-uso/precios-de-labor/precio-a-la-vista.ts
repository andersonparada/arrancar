import type { PrecioDeLaborDto, PrecioDeLaborVisibleDto, VistaDeLabores } from '../../dto/labor.dto.js';

/** El precio como lo ve quien pregunta: sin permiso de ver montos, sin la cifra. */
export const precioALaVista = (precio: PrecioDeLaborDto, { verPrecios }: VistaDeLabores): PrecioDeLaborVisibleDto => ({
  ...precio,
  precio: verPrecios ? precio.precio : null,
});
