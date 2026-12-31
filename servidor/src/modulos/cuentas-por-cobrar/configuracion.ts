import { AJUSTES_DE_NIT_EN_VENTAS_MENORES } from './dominio/receptor-de-factura.js';
import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { CONFIGURACION_DE_CARTERA } from './configuracion-de-cartera.js';
import { AVISO_DE_ANULACION } from './configuracion-del-aviso-de-anulacion.js';
import { REBAJA_SIN_DEVOLVER } from './configuracion-de-rebajas.js';
import { CONFIGURACION_DE_INTERESES } from './configuracion-de-intereses.js';
import { AYUDA_DE_PRESCRIPCION } from './dominio/reportes-de-cartera/prescripcion.js';

const dinero = z.number().nonnegative().multipleOf(0.01);
const porcentaje = z.number().min(0).max(100);

/** Controles de empresa: se cambian por una ruta propia con permiso y auditoría (§14.4, S-23). */
const CONTROLES_DE_EMPRESA: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.descuentos.tope_sin_permiso',
    auditada: true,
    descripcion: 'Porcentaje de descuento o rebaja de precio que cualquier cajero puede dar sin permiso especial.',
    esquema: porcentaje,
    predeterminado: 0,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.descuentos.tope_maximo',
    auditada: true,
    descripcion:
      'Porcentaje máximo de descuento o rebaja de precio, aun con permiso. Una línea nunca llega a total cero.',
    esquema: porcentaje,
    predeterminado: 100,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.movimientos.tope_de_gasto',
    auditada: true,
    requiereModulo: 'bancos',
    descripcion: 'Monto de un gasto desde la caja a partir del cual hace falta comprobante y una segunda persona.',
    esquema: dinero,
    predeterminado: 0,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.mostrador.minutos_de_bloqueo',
    descripcion: 'Minutos de inactividad después de los cuales el mostrador se bloquea.',
    esquema: z.number().int().min(1).max(60),
    predeterminado: 5,
    publica: true,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.inventario.sin_existencia',
    requiereModulo: 'inventarios',
    descripcion: 'Qué hacer al vender algo sin existencia registrada: bloquear la venta o dejarla por descargar.',
    esquema: z.enum(['bloquear', 'descarga_pendiente']),
    predeterminado: 'descarga_pendiente',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.inventario.lote_vencido',
    auditada: true,
    requiereModulo: 'inventarios',
    descripcion:
      'Qué hacer con un lote vencido: no dejar venderlo, o dejar venderlo con la autorización de otra persona. Un lote vencido no se vende al público, ni con autorización: solo como alimento para animales, para reproceso o para reciclaje.',
    esquema: z.enum(['bloquear', 'autorizar']),
    predeterminado: 'bloquear',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.credito.al_exceder_limite',
    auditada: true,
    descripcion: 'Qué hacer cuando un cliente pasa su límite de crédito: avisar, pedir permiso o bloquear.',
    esquema: z.enum(['avisar', 'pedir_permiso', 'bloquear']),
    predeterminado: 'pedir_permiso',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.cierre.arqueo_ciego',
    requiereModulo: 'bancos',
    descripcion: 'Si el arqueo de cierre no muestra lo esperado: según los usuarios de la caja, siempre o nunca.',
    esquema: z.enum(['segun_usuarios', 'siempre', 'nunca']),
    predeterminado: 'segun_usuarios',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.cierre.tolerancia',
    requiereModulo: 'bancos',
    descripcion: 'Diferencia de caja (en quetzales) que se acepta sin pedir motivo. Máximo Q100.',
    esquema: z.number().nonnegative().max(100).multipleOf(0.01),
    predeterminado: 0,
    niveles: ['empresa'],
  }),
];

/** Devolver parte de una venta (VCJ-14): desde qué monto pide otra persona y hasta cuándo se acepta sin pedirla. */
const CONTROLES_DE_DEVOLUCION: readonly DefinicionConfiguracion[] = [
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

/** Topes de la ley que dependen de la instalación y se confirman contra el texto oficial antes de VCJ-4. */
const TOPES_DE_INSTALACION: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.fel.tope_consumidor_final',
    descripcion: 'Monto sobre el cual una factura a consumidor final exige identificar al comprador.',
    esquema: dinero,
    predeterminado: 2500,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.fel.dias_para_anular_consumidor_final',
    descripcion:
      'Días después de la emisión en que todavía se puede anular en la SAT una factura a consumidor final. Lo confirma el contador de la instalación.',
    esquema: z.number().int().min(0).max(60),
    predeterminado: 1,
    niveles: ['instalacion'],
    requiereModulo: 'facturacion-fel',
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.fel.nit_en_ventas_menores',
    descripcion:
      'Con factura electrónica, si en las ventas menores se pide NIT o CUI: sugerirlo, no mostrarlo u obligarlo. Sobre el tope de consumidor final siempre se exige.',
    esquema: z.enum(AJUSTES_DE_NIT_EN_VENTAS_MENORES),
    predeterminado: 'sugerir',
    publica: true,
    niveles: ['instalacion', 'empresa'],
    requiereModulo: 'facturacion-fel',
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.fel.notas_a_consumidor_final',
    descripcion:
      'Si se emiten notas de crédito a consumidor final. Sin esto, en plazo se anula y se factura de nuevo, y vencido el plazo queda por regularizar. Lo confirma el contador de la instalación.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['instalacion'],
    requiereModulo: 'facturacion-fel',
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.fel.constancia_de_pago',
    descripcion:
      'Si la factura no ha salido y el cliente pagó, si se le ofrece una constancia de pago (dice que no es factura).',
    esquema: z.enum(['ofrecer', 'no_ofrecer']),
    predeterminado: 'ofrecer',
    publica: true,
    niveles: ['instalacion', 'empresa'],
    requiereModulo: 'facturacion-fel',
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.control.techo_pequeno_contribuyente',
    descripcion: 'Techo anual de ventas del pequeño contribuyente (formales y de control).',
    esquema: dinero,
    predeterminado: 500285,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.control.tope_de_venta_menor',
    descripcion: 'Monto bajo el cual una venta de un pequeño contribuyente puede consolidarse al cierre.',
    esquema: dinero,
    predeterminado: 50,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.fel.horas_de_contingencia',
    descripcion:
      'Horas de plazo de una contingencia FEL. Sin valor mientras no se confirme la Documentación Técnica FEL: el sistema avisa y no calcula vencimiento.',
    esquema: z.number().int().positive().nullable(),
    predeterminado: null,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.pedidos.habilitados',
    descripcion: 'Si en el mostrador se toman pedidos. Los pendientes se entregan o se anulan aunque se apague.',
    esquema: z.boolean(),
    predeterminado: true,
    publica: true,
    niveles: ['instalacion', 'empresa'],
  }),
  definirConfiguracion({
    clave: 'cuentas-por-cobrar.prescripcion.anios_de_aviso',
    descripcion: `Años de antigüedad de una deuda a partir de los cuales se avisa que puede prescribir. ${AYUDA_DE_PRESCRIPCION}`,
    esquema: z.number().int().min(1).max(5),
    predeterminado: 2,
    niveles: ['instalacion', 'empresa'],
  }),
];

/**
 * Variables de Ventas y cobros: en los niveles empresa e instalación. La única de cuenta es el aviso de
 * anulaciones, porque el representante del usuario pidió que la cuenta decida quién recibe ese correo.
 */
export const configuracionDeCuentasPorCobrar: readonly DefinicionConfiguracion[] = [
  ...CONTROLES_DE_EMPRESA,
  ...CONTROLES_DE_DEVOLUCION,
  REBAJA_SIN_DEVOLVER,
  ...TOPES_DE_INSTALACION,
  AVISO_DE_ANULACION,
  ...CONFIGURACION_DE_CARTERA,
  ...CONFIGURACION_DE_INTERESES,
];
