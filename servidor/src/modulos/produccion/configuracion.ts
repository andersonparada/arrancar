import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { TOLERANCIAS_DE_FABRICA } from './dominio/aprovechamiento.js';

/** Los ajustes de este módulo (`PRODUCCION.md` §5), en los niveles empresa e instalación. */
export const configuracionDeProduccion: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'produccion.costos.incluir_mano_de_obra',
    descripcion:
      'Si los sueldos y el gas entran al costo de lo que se hace aquí. Vale para los lotes nuevos; los ya hechos no cambian.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa', 'instalacion'],
    // La receta necesita saberlo: sin esto no se piden sueldos ni gas que después se ignorarían.
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'produccion.correcciones.foto_de_boleta',
    descripcion:
      'La foto de la boleta al corregir el peso de un lote: «avisar» si falta, u «obligatoria» para aprobarla (conviene ' +
      'si la báscula imprime).',
    esquema: z.enum(['avisar', 'obligatoria']),
    predeterminado: 'avisar',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'produccion.lotes.diferencia_que_pide_explicacion',
    descripcion:
      'Desde qué porcentaje de diferencia con la receta se pregunta qué pasó. Con 0 se pregunta siempre; vacío, nunca.',
    esquema: z.number().min(0).max(100).nullable(),
    predeterminado: TOLERANCIAS_DE_FABRICA.porcentaje,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'produccion.lotes.puntos_de_aprovechamiento',
    descripcion:
      'En un lote que da varios productos y todo se pesa, desde cuántos puntos de diferencia con lo que normalmente ' +
      'se aprovecha se pregunta qué pasó. Con 0 se pregunta siempre; vacío, nunca.',
    esquema: z.number().min(0).max(100).nullable(),
    predeterminado: TOLERANCIAS_DE_FABRICA.puntos,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'produccion.lotes.codigo_automatico',
    descripcion: 'Con sí, el código de cada lote se pone solo; con no, se escribe al anotarlo.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
];
