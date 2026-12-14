import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Los ajustes de los pagos (`docs/modulos/diseno-planilla.md` §10.4, PL-9); solo en los niveles empresa e instalación. */
export const configuracionDePagos: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.pagos.dias_de_cuenta_reciente',
    descripcion:
      'Al transferir, avisa si la cuenta bancaria de la persona se cambió hace menos de estos días (aviso antifraude; no bloquea).',
    esquema: z.number().int().min(1).max(365),
    predeterminado: 30,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
];
