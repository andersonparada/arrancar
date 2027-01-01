import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { alCambiarLasComprasPagadas } from './infraestructura/cambio-de-compras-pagadas.js';
import { CLAVE_DE_AL_CERRAR_EL_ANIO } from './infraestructura/cierre-de-compras-pagadas.js';
import { CLAVE_DE_COMPRAS_PAGADAS } from './infraestructura/compras-pagadas-en-configuracion.js';

const porcentaje = z.number().min(0).max(100).multipleOf(0.01);
const monto = z.number().nonnegative().multipleOf(0.01);
const dias = z.number().int().positive();
/** Una fecha `aaaa-mm-dd` que existe en el calendario (no acepta el 30 de febrero). */
const esFechaReal = (texto: string): boolean => {
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
};
const fechaValida = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(esFechaReal, 'Fecha inexistente.');

/** Una variable: clave, descripción, esquema y valor por omisión. */
type Fila = [clave: string, descripcion: string, esquema: z.ZodType<number>, predeterminado: number];

/** Variable de instalación (la ley es igual para todas las empresas; solo soporte la cambia). */
function deInstalacion([clave, descripcion, esquema, predeterminado]: Fila): DefinicionConfiguracion {
  return definirConfiguracion({
    clave,
    descripcion,
    esquema,
    predeterminado,
    niveles: ['instalacion'],
    publica: false,
  });
}

const filas: Fila[] = [
  ['libro-de-compras.iva.tasa', 'Tasa del IVA, en porcentaje.', porcentaje, 12],
  [
    'libro-de-compras.iva.tasa_de_pequeno_contribuyente',
    'Impuesto del pequeño contribuyente sobre sus ingresos, en porcentaje.',
    porcentaje,
    5,
  ],
  [
    'libro-de-compras.retenciones_iva.exportador_agropecuario',
    'Porcentaje del IVA que retiene el exportador a un proveedor agropecuario.',
    porcentaje,
    65,
  ],
  [
    'libro-de-compras.retenciones_iva.exportador',
    'Porcentaje del IVA que retiene el exportador a los demás proveedores.',
    porcentaje,
    15,
  ],
  [
    'libro-de-compras.retenciones_iva.contribuyente_especial',
    'Porcentaje del IVA que retiene un contribuyente especial.',
    porcentaje,
    15,
  ],
  [
    'libro-de-compras.retenciones_iva.otro_agente',
    'Porcentaje del IVA que retiene un agente designado por la SAT.',
    porcentaje,
    15,
  ],
  [
    'libro-de-compras.retenciones_iva.sector_publico',
    'Porcentaje del IVA que retiene el sector público.',
    porcentaje,
    25,
  ],
  [
    'libro-de-compras.retenciones_iva.minimo',
    'Total del documento (en quetzales) desde el cual retienen los agentes de IVA.',
    monto,
    2500,
  ],
  [
    'libro-de-compras.retenciones_iva.minimo_sector_publico',
    'Total del documento (en quetzales) desde el cual retiene el sector público.',
    monto,
    30000,
  ],
  [
    'libro-de-compras.retenciones_iva.pequeno_contribuyente',
    'Porcentaje del total que se retiene a un pequeño contribuyente.',
    porcentaje,
    5,
  ],
  [
    'libro-de-compras.retenciones_iva.umbral_pequeno_contribuyente',
    'Total (en quetzales) que debe superar la factura de un pequeño contribuyente para retener.',
    monto,
    2500,
  ],
  [
    'libro-de-compras.retenciones_isr.tasa_primer_tramo',
    'Porcentaje de ISR (régimen opcional simplificado) hasta el límite del primer tramo.',
    porcentaje,
    5,
  ],
  [
    'libro-de-compras.retenciones_isr.limite_primer_tramo',
    'Límite (en quetzales) del primer tramo de la retención de ISR.',
    monto,
    30000,
  ],
  [
    'libro-de-compras.retenciones_isr.tasa_excedente',
    'Porcentaje de ISR sobre lo que pasa del primer tramo.',
    porcentaje,
    7,
  ],
  [
    'libro-de-compras.retenciones_isr.factura_especial',
    'Porcentaje de ISR que retiene la empresa que emite una factura especial, sobre el valor sin IVA.',
    porcentaje,
    5,
  ],
  [
    'libro-de-compras.retenciones_isr.minimo',
    'Base (en quetzales) que debe superar la factura para retener ISR.',
    monto,
    2500,
  ],
  [
    'libro-de-compras.plazos.dias_habiles_entero_iva',
    'Días hábiles del mes siguiente para enterar las retenciones de IVA.',
    dias,
    15,
  ],
  [
    'libro-de-compras.plazos.dias_habiles_entero_isr',
    'Días hábiles del mes siguiente para enterar las retenciones de ISR.',
    dias,
    10,
  ],
];

/** Tasas, mínimos y plazos fiscales del libro de compras (`docs/modulos/diseno-datos-libro-de-compras.md` §8). */
export const configuracionDelLibroDeCompras: DefinicionConfiguracion[] = [
  ...filas.map(deInstalacion),
  definirConfiguracion({
    clave: 'libro-de-compras.retenciones_isr.incluye_idp',
    descripcion: 'Incluye el IDP de las compras de combustible en la base de la retención de ISR.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['instalacion', 'empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'libro-de-compras.periodos.control_de_declarados',
    descripcion:
      'Bloquea registrar, anular y eliminar documentos (y cambiar el régimen) de los períodos declarados; reabrir el período lo permite. Declarar y el historial funcionan siempre.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'libro-de-compras.bancarizacion.umbral',
    descripcion:
      'Total (en quetzales) desde el cual un pago a un proveedor debe bancarizarse (Decreto 20-2006, art. 20): lo usan Cuentas por pagar, Caja chica y Cuentas por liquidar.',
    conAlgunModulo: ['cuentas-por-pagar', 'caja-chica', 'cuentas-por-liquidar'],
    esquema: z.number().positive().multipleOf(0.01),
    predeterminado: 30000,
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: CLAVE_DE_AL_CERRAR_EL_ANIO,
    descripcion: 'Qué pasa al cerrar el año si hay compras pagadas sin decir con qué.',
    requiereModulo: 'contabilidad',
    esquema: z.enum(['impide', 'pide_motivo']),
    etiquetas: { impide: 'No deja cerrar el año', pide_motivo: 'Deja cerrar si se escribe el motivo' },
    predeterminado: 'impide',
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: CLAVE_DE_COMPRAS_PAGADAS,
    descripcion:
      'Anotar aquí cómo se pagó cada compra. Para empresas que no llevan aparte lo que deben: cada factura dice si ya se pagó y con qué.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: true,
    auditada: true,
    alCambiar: alCambiarLasComprasPagadas,
  }),
  definirConfiguracion({
    clave: 'libro-de-compras.regimenes.fecha_de_derogacion',
    descripcion:
      'Primer día (aaaa-mm-dd) en que ya no se aceptan los regímenes ni los documentos derogados por el Decreto 31-2024 (pequeño contribuyente electrónico y agropecuario).',
    esquema: fechaValida,
    predeterminado: '2025-07-09',
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'libro-de-compras.dte.encabezados_adicionales',
    descripcion:
      'Títulos de columna extra que reconoce el archivo de DTE recibidos de la SAT, como JSON: {"<campo o impuesto>": ["<título>"]}. Solo agrega variantes; sirve cuando la SAT cambia un título.',
    esquema: z.string().max(4000),
    predeterminado: '{}',
    niveles: ['instalacion'],
    publica: false,
  }),
];
