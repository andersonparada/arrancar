import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { BASES_DE_LA_COSECHA } from './dominio/base-de-la-cosecha.js';

/**
 * La renta en especie (`docs/modulos/diseno-cultivos.md` §5.11 y la respuesta del 2026-12-14): lo que es interpretación
 * se configura; la aritmética del contrato y la integridad del costo no.
 */
export const RENTA_EN_ESPECIE: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.fecha_contable',
    descripcion: 'Fecha contable de la renta de un mes: su último día (sin pasar de hoy) o su primer día.',
    esquema: z.enum(['ultimo_dia', 'primer_dia']),
    predeterminado: 'ultimo_dia',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.tope_por_cosecha',
    descripcion:
      'Tope de la renta «por cosecha»: por temporada (los ciclos del contrato que se traslapan), por ciclo, o sin tope y solo con aviso.',
    esquema: z.enum(['por_temporada', 'por_ciclo', 'sin_tope_con_aviso']),
    predeterminado: 'por_temporada',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.porcentaje',
    descripcion:
      'Renta en porcentaje de la cosecha: se devenga a la cosecha (una vez por ciclo) o se estima por mes y se ajusta contra la cosecha real al cerrar.',
    esquema: z.enum(['a_la_cosecha', 'estimado_mensual_con_ajuste']),
    predeterminado: 'a_la_cosecha',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.ajuste_al_cerrar',
    descripcion:
      'Al cerrar un ciclo con renta en porcentaje estimada por mes, el cierre ajusta la renta a la cosecha real con un devengo de ajuste (automático: lo que sobra se revierte y lo que falta se propone, que quien cierra puede bajar con motivo) o rechaza el cierre mientras haya diferencia para que se corrija a mano (exigir_manual).',
    esquema: z.enum(['automatico', 'exigir_manual']),
    predeterminado: 'automatico',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.dias_para_devengo_antiguo',
    descripcion:
      'Días desde el último devengo de renta en especie de un contrato a partir de los cuales la pantalla del cierre propone un precio más reciente para valuar lo que falta de renta (el precio en finca de la cosecha más reciente o el de referencia) y avisa que revise el valor. Con 0 se apaga el aviso.',
    esquema: z.number().int().min(0).max(3650),
    predeterminado: 90,
    niveles: ['cuenta', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.fuera_de_la_vida_del_ciclo',
    descripcion: 'Devengar la renta de un mes que no cae en la vida del ciclo destino: bloquear o solo avisar.',
    esquema: z.enum(['bloquear', 'avisar']),
    predeterminado: 'bloquear',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.base_de_la_cosecha',
    descripcion:
      'Con qué se calcula la renta en porcentaje de la cosecha: «parcela_anotada» cuenta entera para su contrato la cosecha que dice de qué parcela salió y reparte por área sembrada la que no lo dice; «area_sembrada» reparte todo por área, aunque haya parcela anotada (el trato «al parejo»). El ciclo copia la opción con su primera cosecha y ya no cambia.',
    esquema: z.enum(BASES_DE_LA_COSECHA),
    predeterminado: 'parcela_anotada',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.renta_en_especie.articulo_distinto',
    descripcion:
      'Un artículo distinto al del contrato (o al de sus rentas, si no tiene), al devengar y al cerrar el ciclo: se avisa y hay que confirmarlo, o se bloquea.',
    esquema: z.enum(['avisar', 'bloquear']),
    predeterminado: 'avisar',
    niveles: ['empresa'],
  }),
];
