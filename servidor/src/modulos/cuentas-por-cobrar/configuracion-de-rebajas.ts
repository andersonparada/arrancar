import { z } from 'zod';
import { definirConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** La rebaja sin devolver (FEL-C18B): desde qué monto pide otra persona. */
export const REBAJA_SIN_DEVOLVER = definirConfiguracion({
  clave: 'cuentas-por-cobrar.notas_de_venta.monto_sin_autorizacion',
  auditada: true,
  requiereModulo: 'facturacion-fel',
  descripcion:
    'Monto rebajado de una venta sin devolver (sumando sus rebajas) hasta el cual no se pide una segunda persona. Con 0 se pide siempre.',
  esquema: z.number().nonnegative().multipleOf(0.01),
  predeterminado: 0,
  niveles: ['instalacion', 'empresa'],
});
