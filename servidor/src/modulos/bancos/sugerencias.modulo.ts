import { z } from 'zod';
import { definirConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { CONFIANZA_MINIMA_POR_OMISION, VIDA_MEDIA_POR_OMISION } from './dominio/sugerencias/constantes.js';

/** La configuración de las sugerencias de concepto de Bancos (niveles empresa e instalación). */
export const configuracionDeSugerencias = [
  definirConfiguracion({
    clave: 'bancos.sugerencias.vida_media_dias',
    descripcion: 'Días tras los cuales un movimiento clasificado pesa la mitad al sugerir el concepto de otro.',
    esquema: z.number().int().min(30).max(1095),
    predeterminado: VIDA_MEDIA_POR_OMISION,
    niveles: ['instalacion', 'empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'bancos.sugerencias.confianza_minima',
    descripcion: 'Confianza (en %) desde la que un concepto se muestra como sugerido.',
    esquema: z.number().int().min(30).max(95),
    predeterminado: CONFIANZA_MINIMA_POR_OMISION,
    niveles: ['instalacion', 'empresa'],
    publica: false,
  }),
];
