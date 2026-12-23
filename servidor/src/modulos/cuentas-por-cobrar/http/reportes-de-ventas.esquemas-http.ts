import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { FILTROS_DE_CLASE } from '../dominio/reportes-de-cartera/cartera-al-corte.js';
import { ESTADOS_DE_CONTROL } from '../dominio/reportes-de-ventas/de-control.js';
import { TIPOS_DE_MOVIMIENTO_DE_CAJA } from '../infraestructura/persistencia/movimientos-de-caja.restricciones.js';

const id = z.uuid().optional();
const nombreCorto = z
  .string()
  .regex(/^[a-z_-]{1,40}$/)
  .optional();

/** Un solo esquema para todos: cada reporte usa los filtros que le tocan e ignora los demás. */
export const esquemaDeReporteDeVentas = z.object({
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  cajaId: id,
  formaId: id,
  vendedorId: id,
  usuarioId: id,
  clase: z.enum(FILTROS_DE_CLASE).optional(),
  estado: z.enum(ESTADOS_DE_CONTROL).optional(),
  tipo: z.enum(TIPOS_DE_MOVIMIENTO_DE_CAJA).optional(),
  accion: nombreCorto,
  recurso: nombreCorto,
  anio: z.coerce.number().int().min(2000).max(2100).optional(),
});
