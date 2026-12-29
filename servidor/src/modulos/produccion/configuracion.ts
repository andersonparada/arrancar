import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Los ajustes de este módulo (`PRODUCCION.md` §5), en los niveles empresa e instalación. */
export const configuracionDeProduccion: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'produccion.costos.incluir_mano_de_obra',
    descripcion:
      'Si los sueldos y el gas entran al costo de lo que se hace aquí. Vale para los lotes nuevos; los ya hechos no cambian.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
];
