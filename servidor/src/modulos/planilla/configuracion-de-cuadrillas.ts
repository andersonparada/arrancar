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
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.encargado_obligatorio',
    descripcion:
      'Si toda cuadrilla propia debe decir quién la dirige. Si no es obligatorio, la que no lo diga se guarda con un aviso.',
    esquema: z.boolean(),
    predeterminado: false,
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
      'Elija lo que acordó con sus trabajadores. Si acordó pagar el día y además las tareas, escoja «El día y sus tareas». Se propone para quien tiene pago mixto e hizo tareas, y se puede cambiar persona por persona. Cambiar esta opción no cambia lo que ya acordó con quienes trabajan con usted.',
    esquema: z.enum(['tarea', 'dia_y_tarea']),
    predeterminado: 'tarea',
    niveles: NIVELES,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.altas_con_jornadas_anteriores',
    descripcion:
      'Qué pasa al dar de alta a alguien mientras la cuadrilla tiene jornadas anteriores sin repartir, en las que ya no se le podría poner.',
    esquema: z.enum(['avisar', 'bloquear']),
    predeterminado: 'avisar',
    niveles: NIVELES,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.cuadrillas.dias_para_avisar_jornada_antigua',
    descripcion:
      'Con cuántos días de atraso se avisa al anotar o repartir una jornada. Solo avisa. Vacío: no se avisa.',
    esquema: z.number().int().positive().max(3650).nullable(),
    predeterminado: 15,
    niveles: NIVELES,
    publica: false,
  }),
];
