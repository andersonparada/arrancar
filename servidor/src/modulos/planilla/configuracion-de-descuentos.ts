import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** La configuración de los descuentos programados y sus reintegros (`diseno-planilla.md` §37.9). */
export const configuracionDeDescuentos: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.descuentos.aumento_de_deuda',
    descripcion:
      'Qué pasa al subir el monto total de una deuda con el patrono: avisar, o exigir_constancia (la constancia del aumento reemplaza la del descuento y la anterior queda en la auditoría).',
    esquema: z.enum(['avisar', 'exigir_constancia']),
    predeterminado: 'avisar',
    niveles: ['empresa', 'instalacion'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.descuentos.dias_aviso_inicio_lejano',
    descripcion: 'A partir de cuántos días de hoy se avisa que un descuento empieza a cobrarse muy tarde.',
    esquema: z.number().int().min(1).max(730),
    predeterminado: 90,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: false,
  }),
  definirConfiguracion({
    clave: 'planilla.descuentos.forma_de_reintegro',
    requiereModulo: 'bancos',
    descripcion:
      'Cómo se le devuelve al trabajador lo que se le descontó de más: en_planilla (un ingreso que no es salario en la siguiente planilla) o por_bancos (transferencia o cheque desde el banco).',
    esquema: z.enum(['en_planilla', 'por_bancos']),
    predeterminado: 'en_planilla',
    niveles: ['empresa', 'instalacion'],
    publica: true,
    auditada: true,
  }),
];
