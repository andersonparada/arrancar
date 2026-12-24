import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Cosechas de un coproducto o un subproducto que llegan aparte del principal (`docs/modulos/diseno-cultivos.md` §3.6 y la
 * respuesta del 2026-12-14, CU-7). Rigen solo hacia adelante; la fórmula de equivalentes y los topes (valor neto realizable
 * y saldo del ciclo) no se configuran.
 */
export const COSECHAS_APARTE: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.cosechas.pedir_parcela',
    descripcion:
      'Si al registrar una cosecha se pide de qué parcela salió: «opcional» deja contestar «No sé / varias parcelas»; «obligatoria» no acepta la cosecha sin parcela; «no_pedir» no la pregunta, y entonces la renta en porcentaje de un ciclo con varias parcelas sale por área sembrada. Si el ciclo tiene una sola parcela, se anota sola. No cambia las cosechas ya anotadas. No use «obligatoria» si alguna cosecha llega revuelta de varias parcelas, como el tabaco de la galera: obligaría a inventar el dato.',
    esquema: z.enum(['opcional', 'obligatoria', 'no_pedir']),
    predeterminado: 'opcional',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.cosechas.coproducto_aparte',
    descripcion:
      'Cosecha de un coproducto sin el principal (el frijol de la milpa, que se arranca otro día): «equivalente_por_valor» le da el costo del principal por su precio relativo; «valor_neto» lo deja a su valor neto de venta; «rechazar» no la acepta.',
    esquema: z.enum(['equivalente_por_valor', 'valor_neto', 'rechazar']),
    predeterminado: 'equivalente_por_valor',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.cosechas.subproducto_aparte',
    descripcion:
      'Cosecha de un subproducto solo (el rastrojo o la broza): «valor_neto_con_tope» entra a su valor neto de venta sin pasar del saldo del ciclo; «sin_valor» entra a costo cero (solo si es de poca importancia); «rechazar» no la acepta.',
    esquema: z.enum(['valor_neto_con_tope', 'sin_valor', 'rechazar']),
    predeterminado: 'valor_neto_con_tope',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.cosechas.subproducto_tras_cierre',
    descripcion:
      'Subproducto que llega con el ciclo ya cerrado: «rechazar» no lo recibe (véndalo directo como otro ingreso, sin pasarlo por la bodega); «costo_cero» lo recibe en la bodega a costo cero, solo si es de poca importancia; «otros_ingresos» lo recibe a su valor neto realizable contra el rol contable «Otros ingresos: subproductos de ciclos cerrados» (la empresa elige su cuenta con el enlace del rol; sin enlace va a «Otros ingresos»). Si la empresa lleva contabilidad, «otros_ingresos» exige que el rol «otros_ingresos_de_subproductos» o el rol «otros_ingresos» tenga enlace; sin ninguno de los dos, la cosecha se rechaza y se avisa al administrador. Con «costo_cero» y con el ciclo cerrado rige solo esta clave; «subproducto_aparte» rige con el ciclo abierto. Advertencia: en el régimen sobre las utilidades, «otros_ingresos» puede adelantar renta si hay un 31 de diciembre entre la cosecha y la venta; confírmelo con el contador de la empresa.',
    esquema: z.enum(['rechazar', 'costo_cero', 'otros_ingresos']),
    predeterminado: 'rechazar',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.cosechas.dias_subproducto_tras_cierre',
    descripcion:
      'Hasta cuántos días después del cierre del ciclo se reciben subproductos suyos con «costo_cero» u «otros_ingresos». Pasado ese plazo, el subproducto se vende directo como otro ingreso, sin pasarlo por la bodega.',
    esquema: z.number().int().min(1).max(730),
    predeterminado: 90,
    niveles: ['cuenta', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.cosechas.umbral_subproducto_importante',
    descripcion:
      'Porcentaje desde el cual un subproducto deja de ser de poca importancia: su valor neto (precio de referencia menos costos de venta estimados) dividido entre el valor neto de lo cosechado en el ciclo (cada renglón menos sus costos de venta). Al pasarlo se avisa para que pase a coproducto y, con «sin_valor» o con «costo_cero» tras el cierre, la cosecha se rechaza en vez de entrar a costo cero. Con «otros_ingresos» no interviene.',
    esquema: z.number().min(0).max(100).multipleOf(0.01),
    predeterminado: 10,
    niveles: ['cuenta', 'empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.cosechas.avisar_costo_sin_absorber',
    descripcion:
      'Avisa, a quien ve costos, cuando al cosechar queda costo del ciclo sin absorber porque el principal y los coproductos no pueden pasar de su valor neto realizable (posible pérdida del ciclo). Lo que queda sigue en el saldo del ciclo; el tope no se configura.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['cuenta', 'empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.cosechas.sin_produccion_esperada',
    descripcion:
      'Cosecha de un producto o coproducto cuando el ciclo no tiene su producción esperada (la del principal o la de algún coproducto): «avisar» registra la cosecha con el costo acumulado a la fecha y el aviso de anotarla; «bloquear» no la acepta hasta que se anote. El cierre del ciclo corrige la diferencia.',
    esquema: z.enum(['avisar', 'bloquear']),
    predeterminado: 'avisar',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
    publica: true,
  }),
];
