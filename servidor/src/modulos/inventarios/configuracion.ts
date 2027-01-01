import { z } from 'zod';
import { CAUSAS_DE_DESCARTE_DE_COMPRA } from '../core/contratos/libro-de-compras-inventario.contratos.js';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { PORCENTAJE_DE_MERMA_QUE_AVISA } from './dominio/margen-de-merma.js';

/**
 * Los ajustes de Inventarios (`docs/modulos/diseno-inventarios.md` §10.4); en los niveles empresa e instalación, salvo
 * las de la bandeja (`recepciones.*`), que son de cuenta y empresa (CT-INV, INV-5d). Algunos los usan pasos que vienen después (INV-4 en adelante); aquí solo se declaran.
 */
export const configuracionDeInventarios: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'inventarios.costeo.metodo_inicial',
    descripcion:
      'El método de costeo que se propone y que se fija con el primer movimiento si nadie lo eligió: promedio ponderado o PEPS.',
    esquema: z.enum(['promedio_ponderado', 'peps']),
    predeterminado: 'promedio_ponderado',
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'inventarios.traslados.con_transito',
    descripcion: 'Si un traslado entre bodegas pasa por «en tránsito» hasta que la bodega de destino lo recibe.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'inventarios.ajustes.requiere_aprobacion',
    descripcion:
      'Si un ajuste de faltante o sobrante necesita que otra persona lo apruebe antes de mover el inventario. Apagada, quien lo registra también puede anularlo.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.ajustes.aprobar_lo_propio',
    descripcion:
      'Si quien registra un ajuste puede aprobarlo y anularlo él mismo, corregir su soporte e indicar que no se factura ' +
      '(sin segregación de funciones). El dueño nombrado de la empresa ya puede hacerlo sin encenderla.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.ajustes.destino_del_sobrante',
    descripcion:
      'A dónde se lleva el valor de un sobrante: otros ingresos o menor costo de ventas (solo viaja en el evento).',
    esquema: z.enum(['otros_ingresos', 'menor_costo_de_ventas']),
    predeterminado: 'otros_ingresos',
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.entradas_por_facturar.liga_otra_persona',
    requiereModulo: 'libro-de-compras',
    descripcion:
      'Si la factura de lo que llegó antes la tiene que ligar una persona distinta de quien lo anotó (separación de funciones).',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.mermas.porcentaje_que_avisa',
    descripcion:
      'Al registrar un porcentaje de merma, avisa (sin bloquear) si pasa de este porcentaje de lo vendido. Con 0 avisa siempre; vacío, nunca.',
    esquema: z.number().min(0).max(100).nullable(),
    predeterminado: PORCENTAJE_DE_MERMA_QUE_AVISA,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.conteos.bloquear_bodega',
    descripcion: 'Si una bodega no recibe ni entrega mercadería mientras se cuenta.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.vencimientos.dias_de_aviso',
    descripcion: 'Días antes del vencimiento en que un lote aparece como «por vencer».',
    esquema: z.number().int().positive(),
    predeterminado: 30,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'inventarios.salidas.exigir_uso_de_la_obra',
    requiereModulo: 'activos-fijos',
    descripcion:
      'En una salida a obra de un activo fijo, obliga a decir si es material de obra o mercadería para uso propio (U-6). Apagada, se toma como material de obra.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.salidas.avisar_entradas_sin_documento',
    requiereModulo: 'activos-fijos',
    descripcion:
      'En una salida a obra, avisa (sin bloquear) si algún artículo tiene entradas sin documento de compra en el mes, porque su costo en la obra no tiene factura (U-6).',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'inventarios.recepciones.avisar_nota_sin_marca',
    requiereModulo: ['contabilidad', 'libro-de-compras'],
    descripcion:
      'Con Contabilidad, avisa (sin bloquear) de una nota de crédito sin la marca de inventario de una compra que sí la llevaba (la nota rebajó el gasto y no el inventario): al devolver con ella y al descartar la compra porque ya está en los saldos iniciales.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['cuenta', 'empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'inventarios.recepciones.causa_al_descartar_compra_anterior',
    requiereModulo: 'libro-de-compras',
    descripcion:
      'La causa que viene marcada al descartar una compra emitida antes del inicio de la empresa: ya está en los saldos iniciales, es un gasto, o ninguna para obligar a elegir.',
    esquema: z.enum([...CAUSAS_DE_DESCARTE_DE_COMPRA, 'ninguna']),
    predeterminado: 'saldos_iniciales',
    niveles: ['cuenta', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.recepciones.causa_del_resto',
    requiereModulo: 'libro-de-compras',
    descripcion:
      'La causa que viene marcada al descartar el resto de una compra que no llegó completa: es un gasto, ya está en los saldos iniciales, no llegará y no habrá nota, o ninguna para obligar a elegir.',
    esquema: z.enum(['ninguna', 'gasto', 'saldos_iniciales', 'sin_soporte']),
    predeterminado: 'ninguna',
    niveles: ['cuenta', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'inventarios.recepciones.meses_para_preguntar_saldo_inicial',
    requiereModulo: 'libro-de-compras',
    descripcion:
      'Meses desde el inicio de la empresa en que, al descartar una compra, se pregunta si la mercadería ya estaba en el saldo inicial. Pasados (o con 0) la pregunta queda tras un enlace.',
    esquema: z.number().int().min(0).max(24),
    predeterminado: 3,
    niveles: ['cuenta', 'empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'inventarios.codigos.prefijo',
    descripcion: 'Prefijo del código que se propone al registrar un artículo (el correlativo sigue después).',
    esquema: z.string().trim().max(10),
    predeterminado: 'ART-',
    niveles: ['empresa'],
    publica: true,
  }),
];
