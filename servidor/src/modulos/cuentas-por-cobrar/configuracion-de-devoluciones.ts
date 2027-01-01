import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const dinero = z.number().nonnegative().multipleOf(0.01);

/** Devolver parte de una venta (VCJ-14): desde qué monto pide otra persona y hasta cuándo se acepta sin pedirla. */
export const CONTROLES_DE_DEVOLUCION: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.devoluciones_de_venta.monto_sin_autorizacion',
    auditada: true,
    descripcion:
      'Monto devuelto de una venta (sumando sus devoluciones) hasta el cual no se pide una segunda persona. Con 0 se pide siempre.',
    esquema: dinero,
    predeterminado: 0,
    niveles: ['instalacion', 'empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.devoluciones_de_venta.dias_para_aceptar',
    descripcion:
      'Días después de la venta en que una devolución se acepta como de costumbre; pasados, pide una segunda persona. Sin valor, no hay plazo.',
    esquema: z.number().int().min(0).max(3650).nullable(),
    predeterminado: null,
    niveles: ['instalacion', 'empresa'],
  }),
];
