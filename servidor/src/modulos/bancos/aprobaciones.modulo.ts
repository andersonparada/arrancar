import { z } from 'zod';
import {
  definirConfiguracion,
  type DefinicionConfiguracion,
  type DefinicionPermiso,
} from '../core/modulos-sistema/definicion-modulo.js';
import { aCentavos } from './dominio/centavos.js';
import { AYUDA_DE_LAS_FIRMAS, AYUDA_DE_LOS_TIPOS, AYUDA_DE_NIVELES } from './textos-de-aprobaciones.js';

/**
 * Los permisos de las aprobaciones de cheques, notas de débito y transferencias
 * (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §7). Solicitar y cancelar usan los permisos de la
 * acción (`bancos.cheques.emitir`, `bancos.notas.crear`, `bancos.transferencias.crear`).
 */
export const permisosDeAprobaciones: readonly DefinicionPermiso[] = [
  { clave: 'bancos.solicitudes.ver', descripcion: 'Ver la bandeja, la ficha y el reporte de solicitudes' },
  {
    clave: 'bancos.solicitudes.aprobar',
    descripcion: 'Aprobar y rechazar solicitudes, y decidir qué conceptos de nota de débito piden aprobación',
  },
  {
    clave: 'bancos.solicitudes.registrar-referencia',
    descripcion: 'Registrar la referencia del banco de las notas y transferencias aprobadas',
  },
  { clave: 'bancos.solicitudes.exportar', descripcion: 'Exportar el reporte de solicitudes a Excel' },
];

/** Se guarda sin ceros a la izquierda: el mismo monto escrito de otra forma no es un cambio. */
const montoDelNivel = z
  .string()
  .regex(/^\d{1,12}\.\d{2}$/, 'Escriba el monto con dos decimales, por ejemplo 5000.00.')
  .overwrite((monto) => monto.replace(/^0+(?=\d)/, ''));

/**
 * Los controles de Bancos (AB-8): se cambian con motivo, dejan rastro permanente en `bancos.configuracion` y son de
 * cada empresa; el archivo de la instalación no los fija para todas a la vez.
 */
export const CONTROL_DE_LA_EMPRESA = { niveles: ['empresa'], auditada: true } as const;

/** Uno o dos niveles: «desde» crece y los aprobadores no bajan. */
const esquemaDeNiveles = z
  .array(z.object({ desde: montoDelNivel, aprobadores: z.union([z.literal(1), z.literal(2)]) }))
  .min(1)
  .max(2)
  .refine(
    ([primero, segundo]) =>
      !segundo || (aCentavos(segundo.desde) > aCentavos(primero!.desde) && segundo.aprobadores >= primero!.aprobadores),
    'El segundo nivel debe empezar en un monto mayor y no pedir menos aprobadores.',
  );

const delTipo = (clave: string, descripcion: string): DefinicionConfiguracion =>
  definirConfiguracion({
    clave: `bancos.aprobaciones.${clave}`,
    descripcion: `${descripcion} ${AYUDA_DE_LOS_TIPOS} ${AYUDA_DE_LAS_FIRMAS}`,
    esquema: z.boolean(),
    predeterminado: false,
    ...CONTROL_DE_LA_EMPRESA,
    publica: true,
  });

/** Qué pasa por aprobación, desde cuánto y cuántas personas, cómo se suma al mismo beneficiario y el aviso de la referencia. */
export const configuracionDeAprobaciones: readonly DefinicionConfiguracion[] = [
  delTipo('cheques', 'Los cheques que se emiten en Bancos piden aprobación de otra persona.'),
  delTipo('notas_de_debito', 'Las notas de débito con un concepto que pide aprobación necesitan la de otra persona.'),
  delTipo('transferencias', 'Las transferencias entre cuentas propias piden aprobación de otra persona.'),
  definirConfiguracion({
    clave: 'bancos.aprobaciones.niveles',
    descripcion: `Uno o dos niveles: desde qué monto (en quetzales, sumando lo del mismo beneficiario) piden uno o dos aprobadores. Lo que no llega al primer nivel no pide aprobación. ${AYUDA_DE_NIVELES} ${AYUDA_DE_LAS_FIRMAS}`,
    esquema: esquemaDeNiveles,
    predeterminado: [{ desde: '0.00', aprobadores: 1 }],
    ...CONTROL_DE_LA_EMPRESA,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'bancos.aprobaciones.acumular_por',
    descripcion:
      'Cómo se suman los pagos al mismo beneficiario para elegir el nivel: por día, por semana (ISO, de lunes a domingo) o sin sumar.',
    esquema: z.enum(['dia', 'semana', 'no']),
    predeterminado: 'dia',
    ...CONTROL_DE_LA_EMPRESA,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'bancos.aprobaciones.dias_sin_referencia',
    descripcion: 'Días tras los que una nota o transferencia aprobada sin la referencia del banco aparece como aviso.',
    esquema: z.number().int().min(1).max(30),
    predeterminado: 3,
    niveles: ['instalacion', 'empresa'],
    publica: false,
  }),
];
