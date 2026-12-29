import { z } from 'zod';
import { definirConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

export const EXIGIR_MOTIVO = 'presupuestos.cambios.exigir_motivo';

/** Solo por empresa y con motivo: la cambia soporte. Llega al cliente para marcar el motivo como obligatorio. */
export const configuracionDePresupuestos = [
  definirConfiguracion({
    clave: EXIGIR_MOTIVO,
    descripcion: 'Exigir el motivo al ampliar, reducir o trasladar un presupuesto aprobado',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    auditada: true,
    publica: true,
  }),
];
