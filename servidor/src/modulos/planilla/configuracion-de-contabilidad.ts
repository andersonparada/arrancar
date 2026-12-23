import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import {
  registrarElCambioDeProvisiones,
  registrarElCambioDeSeparacion,
} from './infraestructura/cambio-de-registro-de-provisiones.js';

const NIVELES = ['empresa', 'instalacion'] as const;
/** Lo que es política contable de cada entidad no lo fija el servidor: Soporte no la cambia ni hacia atrás. */
const SOLO_EMPRESA = ['empresa'] as const;

/**
 * Cómo Planilla le pasa sus hechos a Contabilidad (`docs/modulos/diseno-planilla.md` §9.3, PL-CT; decisión del
 * representante del 2026-12-15). Todo lo que cambia una partida o se aparta de la NIIF es auditado, con su motivo. El detalle de las
 * provisiones por trabajador (`detalle_de_provisiones`) vive en `configuracion-de-la-carga.ts`.
 */
export const configuracionDeContabilidad: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.contabilidad.detalle_de_sueldos_por_pagar',
    requiereModulo: 'contabilidad',
    descripcion:
      'Cómo se muestran los sueldos por pagar en la partida: una línea por trabajador (por omisión; el contador ve el auxiliar por persona en Contabilidad) o una sola línea agregada, que expone menos datos personales.',
    esquema: z.enum(['por_trabajador', 'agregado']),
    predeterminado: 'por_trabajador',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.contabilidad.registrar_provisiones',
    requiereModulo: 'contabilidad',
    descripcion:
      'Si Contabilidad registra las provisiones de aguinaldo, Bono 14, vacaciones e indemnización (NIIF para las PYMES, sección 28). Con «no», lo pagado va directo al gasto: se aparta de la NIIF y sirve a la empresa sin contabilidad completa. Es una política contable de cada empresa (NIIF para las PYMES, 10.7 y 10.8): solo se cambia en la empresa, con motivo. Rige desde el primer día del mes siguiente al cambio (cada planilla aplica el valor vigente en su fecha de devengo); fuera del inicio del ejercicio (1 de enero) se avisa, porque el ISR es anual. Los saldos de provisión que queden los revierte el contador y la cuadratura lo avisa. Planilla sigue calculando las provisiones para el finiquito.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: SOLO_EMPRESA,
    publica: false,
    auditada: true,
    alCambiar: registrarElCambioDeProvisiones,
  }),
  definirConfiguracion({
    clave: 'planilla.contabilidad.ventaja_economica',
    requiereModulo: 'contabilidad',
    descripcion:
      'Qué hace Contabilidad con la ventaja económica (vivienda, ración u otra): no asentarla (por omisión) o asentarla contra el rol «especie entregada al personal». La especie de alimentos siempre se asienta.',
    esquema: z.enum(['no_asentar', 'asentar_contra_rol']),
    predeterminado: 'no_asentar',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.contabilidad.especie_con_iva',
    requiereModulo: 'contabilidad',
    descripcion:
      'Si la especie entregada al personal causa IVA (Ley del IVA, art. 3, num. 6): según el régimen de la empresa, sí o no. Planilla no calcula IVA: con «sí» solo avisa que el contador debe emitir la factura o la autofactura.',
    esquema: z.enum(['segun_regimen', 'si', 'no']),
    predeterminado: 'segun_regimen',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.contabilidad.liberacion_en_produccion',
    requiereModulo: 'contabilidad',
    conAlgunModulo: ['cultivos', 'ganaderia'],
    descripcion:
      'A dónde va lo que se libera de una provisión cuando el costo era de producción: a «recuperación de provisiones laborales» (por omisión) o a la transitoria «mano de obra por asignar», solo si el módulo de rubro la absorbe.',
    esquema: z.enum(['recuperacion', 'por_asignar']),
    predeterminado: 'recuperacion',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.contabilidad.sobrante_de_provision',
    requiereModulo: 'contabilidad',
    descripcion:
      'Qué pasa con lo que sobra de la provisión de aguinaldo o Bono 14 al pagarlos: se deja para el ajuste del cierre. Liberarlo al pagar necesita el monto legal del período, que todavía no se calcula, y por eso no se ofrece.',
    esquema: z.enum(['ajuste_del_cierre']),
    predeterminado: 'ajuste_del_cierre',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.contabilidad.separar_no_deducibles',
    requiereModulo: 'contabilidad',
    descripcion:
      'Si el gasto de los sueldos sin planilla del IGSS se separa con la llave «no deducible» (LAT, art. 23 f). Por omisión no: la conciliación se hace con el reporte de PL-12. Cambiarlo fuera del 1 de enero se avisa sin bloquear: separar a mitad del año deja el año con dos criterios y el ISR es anual.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: NIVELES,
    publica: false,
    auditada: true,
    alCambiar: registrarElCambioDeSeparacion,
  }),
];
