import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { MARCOS } from './dominio/marcos/marco.js';

/** Las variables de Contabilidad (`docs/modulos/diseno-contabilidad.md` §9.4); crecen con los pasos del módulo. */
export const configuracionDeContabilidad: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'contabilidad.marco_por_omision',
    descripcion:
      'Marco contable de las empresas que no tienen uno fijado para el ejercicio: NIIF para las Pymes o base fiscal.',
    esquema: z.enum(MARCOS),
    predeterminado: 'niif_pymes',
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: 'contabilidad.partidas.requieren_aprobacion',
    descripcion:
      'Las partidas manuales se envían a aprobar y las contabiliza quien las aprueba (otra persona, salvo permiso).',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'contabilidad.bancos.comisiones_con_factura',
    descripcion:
      'Cómo se contabiliza la comisión del banco que trae factura FEL: por el Libro de compras (la nota se liga a la factura) o por Bancos, sin crédito fiscal.',
    requiereModulo: ['bancos', 'libro-de-compras'],
    esquema: z.enum(['por_libro_de_compras', 'por_bancos']),
    predeterminado: 'por_libro_de_compras',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'contabilidad.inventarios.dias_de_aviso_del_puente',
    descripcion:
      'Días que una compra de inventario puede llevar sin recibirse en bodega antes de que la contabilidad lo avise.',
    requiereModulo: 'inventarios',
    esquema: z.number().int().min(1).max(365),
    predeterminado: 30,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'contabilidad.inventarios.ajuste_de_lo_salido',
    descripcion:
      'A dónde va la parte de un flete o una rebaja que corresponde a mercadería ya salida: a la cuenta de cada salida o todo a costo de ventas. El retiro del dueño, las donaciones, el faltante sin soporte, las obras y lo que va a otro módulo siguen siempre su cuenta. Si tiene rentas exentas o gastos no deducibles, use «Según el destino de cada salida».',
    requiereModulo: 'inventarios',
    esquema: z.enum(['segun_destino', 'costo_de_ventas']),
    predeterminado: 'segun_destino',
    niveles: ['empresa'],
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'contabilidad.inventarios.ajuste_de_lo_producido',
    descripcion:
      'A dónde va la diferencia de costo de lo producido que otro módulo ya sacó de la bodega: a la cuenta de variación de quien lo produjo o a la cuenta con que el otro módulo lo sacó. Nunca va a costo de ventas. Si quiere ver el costo completo de lo que consumió el otro módulo, elija la cuenta con que lo sacó.',
    requiereModulo: 'inventarios',
    esquema: z.enum(['variacion', 'cuenta_del_destino']),
    predeterminado: 'variacion',
    niveles: ['empresa'],
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'contabilidad.impresion.omitir_rubros_en_cero',
    descripcion:
      'El Libro de Estados Financieros impreso (en definitivo y en copia) no lleva los rubros en cero en los dos períodos. Los totales y las utilidades salen siempre.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'contabilidad.cierre.avisar_variacion_en_espera',
    descripcion:
      'Avisar al revisar diciembre y el cierre del año cuánto le falta asentar a la variación de la producción agrícola por hechos que todavía no tienen partida. Es un aviso: no impide cerrar.',
    requiereModulo: 'cultivos',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa'],
  }),
];
