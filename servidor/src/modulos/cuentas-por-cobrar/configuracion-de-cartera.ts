import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Variables de la cartera de clientes (§11.3 de cartera y §24.8-E), solo en los niveles empresa e instalación. */
export const CONFIGURACION_DE_CARTERA: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.vencimientos.meses_por_omision',
    descripcion: 'Meses de plazo de un cliente que no tiene días de crédito propios.',
    esquema: z.number().int().min(0).max(12),
    predeterminado: 1,
    niveles: ['empresa', 'instalacion'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.antiguedad.tramos',
    descripcion: 'Días de cada tramo del reporte de antigüedad de saldos.',
    esquema: z.array(z.number().int().positive().max(3650)).min(1).max(6),
    predeterminado: [30, 60, 90],
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.ajustes.tope_diferencia_menor',
    descripcion: 'Diferencia (en quetzales) que se puede ajustar al cobrar sin otro documento.',
    esquema: z.number().nonnegative().multipleOf(0.01),
    predeterminado: 1,
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.devoluciones.aviso_de_efectivo_desde',
    descripcion:
      'Monto desde el cual, al devolver en efectivo, se sugiere cheque o transferencia. Solo avisa; 0 lo apaga.',
    esquema: z.number().nonnegative().multipleOf(0.01),
    predeterminado: 30000,
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.devoluciones.identificacion_del_saldo',
    descripcion:
      'Si la ficha a cuyo nombre queda el saldo de una factura certificada no tiene NIT ni DPI: avisar y dejar seguir, o exigirlo.',
    esquema: z.enum(['avisar', 'exigir']),
    predeterminado: 'avisar',
    niveles: ['empresa'],
    requiereModulo: 'facturacion-fel',
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.intereses.sobre_lo_exento',
    auditada: true,
    descripcion:
      'El interés por mora de una venta exenta, cobrado con nota de débito: que herede la exención, o que se grave (entonces va en factura aparte). Confírmelo con su contador.',
    esquema: z.enum(['heredar', 'gravar']),
    predeterminado: 'heredar',
    niveles: ['empresa'],
    requiereModulo: 'facturacion-fel',
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.cobros.tope_directo',
    auditada: true,
    descripcion: 'Monto de un cobro directo (sin caja ni banco) a partir del cual hace falta una segunda persona.',
    esquema: z.number().nonnegative().multipleOf(0.01),
    predeterminado: 0,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.cobros.fecha_anterior_a_una_anulacion',
    descripcion:
      'Qué pasa con un cobro fechado antes del día en que se reabrió el saldo que paga (por un cobro o castigo anulado, un cheque rechazado o una recuperación).',
    esquema: z.enum(['avisar', 'bloquear']),
    predeterminado: 'avisar',
    niveles: ['empresa', 'instalacion'],
  }),
];
