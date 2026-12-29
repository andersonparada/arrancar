import { z } from 'zod';
import { definirConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

export const EXIGIR_MOTIVO = 'presupuestos.cambios.exigir_motivo';

export const RESTO_QUE_SE_IGNORA = 'presupuestos.dinero.resto_que_se_ignora';
export const CALCULAR_IMPUESTOS = 'presupuestos.dinero.calcular_iva';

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
  definirConfiguracion({
    clave: RESTO_QUE_SE_IGNORA,
    descripcion: 'En «Dinero por mes», hasta cuánto puede sobrar de un rubro ya gastado para darlo por terminado (Q)',
    esquema: z.number().min(0).max(1_000_000).multipleOf(0.01),
    predeterminado: 100,
    niveles: ['empresa'],
    auditada: true,
    publica: false,
    enPreparacion: true,
  }),
  definirConfiguracion({
    clave: CALCULAR_IMPUESTOS,
    descripcion: 'En «Dinero por mes», calcular el IVA (o el impuesto del régimen) y el ISR opcional',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa'],
    auditada: true,
    publica: false,
    enPreparacion: true,
  }),
];
