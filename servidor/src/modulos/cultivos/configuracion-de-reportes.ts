import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Lo que la empresa elige de los reportes de Cultivos (§13). */
export const REPORTES: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.reportes.avisar_produccion_tras_perdida',
    descripcion:
      'Con sí, la hoja de costo y «Cultivos en proceso» piden revisar la producción esperada de los ciclos sin cerrar que tienen pérdidas registradas. No cambia el cálculo del deterioro posible.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['cuenta', 'empresa'],
  }),
];
