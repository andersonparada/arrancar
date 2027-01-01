import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Ligar la factura con la venta ya anotada sin factura (VCJ-9). */
export const LIGA_DE_FACTURAS: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.facturas.dias_para_ligar_sin_cliente',
    requiereModulo: 'libro-de-ventas',
    descripcion:
      'Días atrás en que, al registrar una factura, se pregunta si es de una venta sin cliente ya anotada sin factura. Sin valor, no hay límite. Con cliente se pregunta siempre.',
    esquema: z.number().int().min(1).max(3650).nullable(),
    predeterminado: 31,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.facturas.dias_para_la_factura_del_dia',
    requiereModulo: 'libro-de-ventas',
    descripcion:
      'Días antes de la factura en que se buscan ventas pequeñas sin factura, aunque no sumen igual. Con 0, solo el mismo día. Si un día suma igual que la factura, se pregunta hasta 31 días atrás.',
    esquema: z.number().int().min(0).max(31),
    predeterminado: 3,
    niveles: ['empresa'],
  }),
];
