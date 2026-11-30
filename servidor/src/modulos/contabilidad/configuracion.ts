import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { MARCOS } from './dominio/marcos/marco.js';

/** Las variables de Contabilidad (`docs/modulos/diseno-contabilidad.md` §9.4); crecen con los pasos del módulo. */
export const configuracionDeContabilidad: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'contabilidad.marco_por_omision',
    descripcion:
      'Marco contable de las empresas que no tienen uno fijado para el ejercicio: NIIF para las Pymes o base fiscal.',
    esquema: z.enum(MARCOS),
    predeterminado: 'niif_pymes',
    niveles: ['instalacion'],
  }),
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
