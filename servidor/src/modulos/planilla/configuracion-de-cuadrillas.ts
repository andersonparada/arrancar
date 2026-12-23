import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/** Las elecciones de negocio de las cuadrillas (§39.9); cada empresa las ajusta. */
export const configuracionDeCuadrillas: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.cuadrillas.jornadas_sin_repartir_al_aprobar',
    descripcion:
      'Si se puede aprobar una planilla con jornadas de su grupo sin repartir. Con «avisar» se aprueba, queda escrito quién lo hizo y esas personas cobran después en una complementaria.',
    esquema: z.enum(['bloquear', 'avisar']),
    predeterminado: 'bloquear',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.encargado_obligatorio',
    descripcion: 'Si toda cuadrilla propia debe decir quién la dirige.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.jornadas_en_otra_localidad',
    descripcion: 'Si una jornada se puede anotar en una localidad distinta de la base de su cuadrilla.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.personas_de_otro_grupo',
    descripcion:
      'Qué pasa al repartir a una persona de otro grupo de pago: cobra en la planilla de su grupo, no en la de la cuadrilla.',
    esquema: z.enum(['avisar', 'rechazar']),
    predeterminado: 'avisar',
    niveles: NIVELES,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.reparto_de_unidades',
    descripcion: 'Cómo propone la pantalla dividir las unidades de una jornada; cada cifra se puede cambiar.',
    esquema: z.enum(['partes_iguales', 'segun_jornales']),
    predeterminado: 'partes_iguales',
    niveles: NIVELES,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.mixto_con_tareas',
    descripcion:
      'Qué se propone pagar a quien tiene pago mixto y ese día hizo tareas. Se puede cambiar persona por persona.',
    esquema: z.enum(['tarea', 'dia_y_tarea']),
    predeterminado: 'tarea',
    niveles: NIVELES,
    publica: true,
  }),
];
