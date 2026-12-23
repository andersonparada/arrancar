import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos de la declaración del IGSS y del pago del ISR retenido (PL-10). */
export const PERMISOS_DE_DECLARACIONES: DefinicionPermiso[] = [
  {
    clave: 'planilla.declaraciones.ver',
    descripcion: 'Ver las declaraciones del IGSS, el ISR retenido y sus avisos',
  },
  {
    clave: 'planilla.declaraciones.preparar',
    descripcion:
      'Preparar la declaración mensual del IGSS con lo que suman las planillas aprobadas (también pide ver montos)',
  },
  {
    clave: 'planilla.declaraciones.presentar',
    descripcion: 'Marcar la declaración como presentada al IGSS (bloquea el mes; también pide ver montos)',
  },
  {
    clave: 'planilla.declaraciones.pagar',
    requiereModulo: 'bancos',
    descripcion: 'Pagar las cuotas del IGSS, IRTRA e INTECAP y el ISR retenido por Bancos (también pide ver montos)',
  },
  {
    clave: 'planilla.declaraciones.anular',
    descripcion: 'Anular declaraciones del IGSS y pagos del ISR retenido (también pide ver montos)',
  },
];
