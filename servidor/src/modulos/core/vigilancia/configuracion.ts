import { z } from 'zod';
import { definirConfiguracion } from '../modulos-sistema/definicion-modulo.js';

/** Claves de los umbrales de los avisos del servidor: todas de nivel instalación. */
export const CLAVES_DE_VIGILANCIA = {
  discoAvisoPorcentaje: 'core.servidor.disco_aviso_porcentaje',
  discoUrgentePorcentaje: 'core.servidor.disco_urgente_porcentaje',
  certificadoDias: 'core.servidor.certificado_dias_de_aviso',
  relojMinutos: 'core.servidor.reloj_minutos_de_tolerancia',
} as const;

const porcentaje = z.number().int().min(50).max(99);

export const variablesDeVigilancia = [
  definirConfiguracion({
    clave: CLAVES_DE_VIGILANCIA.discoAvisoPorcentaje,
    descripcion: 'Porcentaje de disco ocupado desde el que se avisa.',
    esquema: porcentaje,
    predeterminado: 80,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: CLAVES_DE_VIGILANCIA.discoUrgentePorcentaje,
    descripcion: 'Porcentaje de disco ocupado desde el que el aviso es urgente.',
    esquema: porcentaje,
    predeterminado: 90,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: CLAVES_DE_VIGILANCIA.certificadoDias,
    descripcion: 'Con cuántos días de anticipación se avisa que vence el certificado del sitio.',
    esquema: z.number().int().min(1).max(60),
    predeterminado: 14,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: CLAVES_DE_VIGILANCIA.relojMinutos,
    descripcion: 'Minutos que pueden diferir la hora del servidor y la del aparato antes de avisar.',
    esquema: z.number().int().min(1).max(1440),
    predeterminado: 5,
    niveles: ['instalacion'],
  }),
];
