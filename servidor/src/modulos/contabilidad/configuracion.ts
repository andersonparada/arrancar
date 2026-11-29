import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Las variables de Contabilidad (`docs/modulos/diseno-contabilidad.md` §9.4); crecen con los pasos del módulo. */
export const configuracionDeContabilidad: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'contabilidad.partidas.requieren_aprobacion',
    descripcion:
      'Las partidas manuales se envían a aprobar y las contabiliza quien las aprueba (otra persona, salvo permiso).',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: true,
  }),
];
