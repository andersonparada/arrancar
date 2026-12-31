import { z } from 'zod';
import { definirConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

export const AVISO_DE_ANULACION = definirConfiguracion({
  clave: 'cuentas-por-cobrar.fel.aviso_de_anulacion_a',
  auditada: true,
  descripcion:
    'A quién le llega el correo cuando se pide anular la venta de un día anterior: a todos los de acceso total de la cuenta, o solo a los que entran a la empresa.',
  esquema: z.enum(['toda_la_cuenta', 'solo_la_empresa']),
  predeterminado: 'toda_la_cuenta',
  niveles: ['cuenta'],
  requiereModulo: 'facturacion-fel',
});
