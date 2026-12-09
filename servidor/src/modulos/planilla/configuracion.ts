import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Los ajustes de Planilla; solo en los niveles empresa e instalación (`docs/modulos/diseno-planilla.md` §22). */
export const configuracionDePlanilla: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.trabajadores.permitir_sin_igss',
    descripcion:
      'Si se pueden dar de alta trabajadores sin afiliar al IGSS (con su motivo). Apagarlo exige que todos entren afiliados.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
];
