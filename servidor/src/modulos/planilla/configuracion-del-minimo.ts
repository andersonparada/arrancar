import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { COMPLEMENTOS_AL_MINIMO } from './dominio/calculo/entrada.js';

/** Se decide por cuenta y por empresa (manda la empresa): así lo pidió el dueño (PL-DIA, 2026-12-23). */
const NIVELES = ['cuenta', 'empresa'] as const;

/**
 * Lo que Planilla completa cuando un día no llega al mínimo o al jornal pactado (`diseno-dia-de-la-cuadrilla.md` §4.4).
 * La cifra del mínimo no se configura: rige por fecha para toda la instalación y ninguna empresa la aplaza.
 */
export const configuracionDelMinimo: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.minimo.complemento',
    descripcion:
      'A qué días se les paga la diferencia hasta el salario mínimo, como «Complemento al salario mínimo»: a todos, solo a los de tareas u horas, o a ninguno. El tiempo que corta la empresa se paga siempre. Cambiarlo pide el motivo y queda quién lo hizo.',
    esquema: z.enum(COMPLEMENTOS_AL_MINIMO),
    predeterminado: 'todos',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.minimo.piso_del_jornal',
    descripcion:
      'Quien tiene jornal pactado no gana menos en el día por hacer una tarea, ir por hora o estar en una labor por día más barata. Apagarlo pide el motivo y queda quién lo hizo.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
];
