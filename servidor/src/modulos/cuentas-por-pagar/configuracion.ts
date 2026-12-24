import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { configuracionDeAvisos } from './configuracion-de-avisos.js';
import { COMPARADO_EN } from './dominio/tope-de-diferencia.js';
import { MESES_MAXIMOS_POR_OMISION, MESES_POR_OMISION } from './dominio/plazo-por-omision.js';

/** La leyenda al pie de la contraseña impresa mientras la empresa no ponga la suya (dictamen C-CP3-1). */
export const LEYENDA_DE_CONTRASENAS_POR_OMISION =
  'Documentos recibidos para revisión. Esta contraseña no implica aceptación de las facturas; el pago está sujeto a su autorización. Presente esta contraseña para cobrar.';

/** Variables de Cuentas por pagar: solo en los niveles instalación y empresa. */
export const configuracionDeCuentasPorPagar: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cuentas-por-pagar.vencimientos.meses_por_omision',
    descripcion:
      'Meses de crédito que se proponen al recibir un documento de un proveedor sin días de crédito propios (0 es contado).',
    esquema: z.number().int().min(0).max(MESES_MAXIMOS_POR_OMISION),
    predeterminado: MESES_POR_OMISION,
    niveles: ['instalacion', 'empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-pagar.ajustes.tope_diferencia_menor',
    descripcion:
      'Monto máximo (en quetzales) de un ajuste con causa «Diferencia menor» al dar de baja el saldo a favor de una nota de crédito. Con 0 esa causa no se puede usar.',
    esquema: z.number().nonnegative().multipleOf(0.01),
    predeterminado: 25,
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-pagar.pagos.tope_diferencia',
    descripcion:
      'Monto máximo (en quetzales) de la diferencia de centavos que se da por saldada de un documento al pagarlo (solo redondeos: un descuento exige nota de crédito). Con 0 no se puede saldar ninguna.',
    esquema: z.number().nonnegative().multipleOf(0.01),
    predeterminado: 1,
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-pagar.diferencias.comparar_tope_en',
    descripcion:
      'Con qué se compara el tope de una diferencia (de un ajuste «Diferencia menor» o al pagar): «quetzales» (por omisión) la pasa a quetzales al tipo del ajuste o del pago; «moneda_del_documento» la compara tal cual con el tope, sin convertir.',
    esquema: z.enum(COMPARADO_EN),
    predeterminado: 'quetzales',
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-pagar.tipos_de_cambio.pedir_confirmacion_del_tipo_anterior',
    descripcion:
      'Si falta la publicación del tipo de cambio de la fecha, el ajuste de saldo y la aplicación manual de una nota piden confirmar el uso del tipo anterior. Apagada, lo usan sin preguntar.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['instalacion', 'empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-pagar.pagos.tarjeta_en_quetzales_con_deuda_extranjera',
    descripcion:
      'Permite pagar una deuda en moneda extranjera con una tarjeta de crédito en quetzales (el POS local cobra en quetzales), con el tipo acordado del comprobante. Apagada, esa combinación se rechaza.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['instalacion', 'empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'cuentas-por-pagar.contrasenas.leyenda',
    descripcion:
      'Texto al pie de la contraseña de pago impresa. Cada empresa puede reemplazarlo (por ejemplo, con el horario de pagos); vacío, no se imprime.',
    esquema: z.string().max(500),
    predeterminado: LEYENDA_DE_CONTRASENAS_POR_OMISION,
    niveles: ['instalacion', 'empresa'],
    publica: false,
  }),
  ...configuracionDeAvisos,
];
