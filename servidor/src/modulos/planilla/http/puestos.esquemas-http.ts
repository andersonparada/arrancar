import { z } from 'zod';
import {
  decimalOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import {
  CLASES_DE_TRABAJO,
  DESTINOS_DEL_COSTO,
  JORNADAS,
  PERIODICIDADES,
  NATURALEZAS_DE_LA_LABOR,
  TIPOS_DE_PAGO,
  UNIDADES_DEL_SALARIO,
} from '../dominio/datos-de-puesto.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../dominio/salario-minimo.js';

const esquemaConceptoDePuesto = z.object({
  conceptoId: idObligatorio(),
  valor: decimalOpcional(4),
  cantidad: decimalOpcional(2),
});

const camposDelPuesto = {
  nombre: textoObligatorio(80),
  descripcion: textoOpcional(300),
  departamentoId: idOpcional(),
  actividad: opcionObligatoria(ACTIVIDADES_DE_SALARIO_MINIMO),
  tipoDePago: opcionObligatoria(TIPOS_DE_PAGO),
  periodicidad: opcionObligatoria(PERIODICIDADES),
  salarioBase: decimalOpcional(2),
  unidadDelSalario: opcionOpcional(UNIDADES_DEL_SALARIO),
  jornada: opcionObligatoria(JORNADAS),
  horasSemanales: decimalOpcional(1),
  destinoDelCosto: opcionObligatoria(DESTINOS_DEL_COSTO),
  claseDeTrabajo: opcionObligatoria(CLASES_DE_TRABAJO),
  naturalezaDeLaLabor: opcionObligatoria(NATURALEZAS_DE_LA_LABOR),
};

/**
 * Forma de lo que llega al crear o cambiar un puesto; las reglas de negocio las revisa el dominio. Sin `conceptos`, al
 * crear se proponen los de oficio del tipo de pago y al editar se dejan los que tiene.
 */
export const esquemaPuesto = z.object({
  ...camposDelPuesto,
  conceptos: z.array(esquemaConceptoDePuesto).max(40).optional(),
});

/** Lo que trae una fila del Excel: los conceptos no se importan, se proponen los de oficio. */
export const esquemaPuestoEnExcel = z.object(camposDelPuesto);

export const esquemaParamsPuesto = z.object({ puestoId: z.uuid() });
export const esquemaConsultaDePropuesta = z.object({ tipoDePago: opcionObligatoria(TIPOS_DE_PAGO) });

export type PuestoSolicitado = z.infer<typeof esquemaPuesto>;
export type ParamsPuesto = z.infer<typeof esquemaParamsPuesto>;
export type ConsultaDePropuesta = z.infer<typeof esquemaConsultaDePropuesta>;
