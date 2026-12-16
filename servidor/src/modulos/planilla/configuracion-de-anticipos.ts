import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Los ajustes de los anticipos de salario (`docs/modulos/diseno-planilla.md` §31.3). Cambian un control sobre dinero
 * de la empresa: auditados.
 */
export const configuracionDeAnticipos: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.anticipos.separacion_de_funciones',
    descripcion:
      'Qué pasa si quien registra un anticipo también lo paga, o si quien lo registró o pagó condona su saldo: bloquear (otra persona lo paga o lo condona) o avisar (se permite con aviso y rastro). Si Bancos aplica su aprobación al pago, siempre se bloquea.',
    esquema: z.enum(['bloquear', 'avisar']),
    predeterminado: 'avisar',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
];
