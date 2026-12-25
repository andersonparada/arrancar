import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import {
  alCambiarElInicioDeJornales,
  alCambiarElOrigenDeJornales,
} from './infraestructura/cambio-del-origen-de-jornales.js';

const montoOpcional = z.number().positive().multipleOf(0.01).nullable();
const porcentaje = z.number().min(0).max(100).multipleOf(0.01);

/**
 * Jornales de campo (`docs/modulos/diseno-cultivos.md` §10.4 y §22.1). La carga laboral se calcula sobre el salario
 * sin la bonificación: las prestaciones a todos los trabajadores y las cuotas patronales solo a los afiliados al IGSS.
 */
export const JORNALES: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.jornales.tarifa_diaria',
    descripcion:
      'Tarifa diaria (en quetzales) que se propone en cada labor. Con el salario mínimo agrícola vigente y su bonificación incentivo como referencia.',
    esquema: montoOpcional,
    predeterminado: null,
    niveles: ['empresa'],
    requeridaParaOperar: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.origen',
    descripcion:
      'De dónde salen los jornales de las siembras: de Cultivos, o de Planilla («El día de la cuadrilla»). «De Planilla» rige desde la fecha que se ponga en la variable siguiente.',
    esquema: z.enum(['cultivos', 'planilla']),
    predeterminado: 'cultivos',
    niveles: ['empresa'],
    requiereModulo: 'planilla',
    auditada: true,
    alCambiar: alCambiarElOrigenDeJornales,
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.origen_desde',
    descripcion:
      'Desde qué fecha las labores de las siembras se anotan en «El día de la cuadrilla» de Planilla. Sin fecha, se anotan en Cultivos. No puede caer dentro de una planilla ya aprobada que no dejó costo en ninguna siembra, ni hacer que un jornal ya anotado en Cultivos o en El día de la cuadrilla se cuente dos veces.',
    esquema: z.iso.date().nullable(),
    predeterminado: null,
    niveles: ['empresa'],
    requiereModulo: 'planilla',
    auditada: true,
    alCambiar: alCambiarElInicioDeJornales,
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.factor_de_prestaciones',
    descripcion:
      'Porcentaje de prestaciones (aguinaldo, bono 14, vacaciones e indemnización) sobre el salario sin bonificación, para todo trabajador. Referencia: 29.16 si Planilla aparta la reserva para indemnizaciones y 20.83 si no. Lo fija la empresa con su contador. Mientras no lo fije, lo anotado en El día de la cuadrilla se estima con lo que Planilla aparta para prestaciones; las labores anotadas en Cultivos, sin prestaciones.',
    esquema: porcentaje,
    predeterminado: 0,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.factor_de_cuotas_patronales',
    descripcion:
      'Porcentaje de cuotas patronales (IGSS y, si la empresa los paga, IRTRA e INTECAP) sobre el salario sin bonificación, solo para los trabajadores afiliados al IGSS. Referencia: 10.67 solo con IGSS, 11.67 con IRTRA o INTECAP y 12.67 con ambos. Lo fija la empresa con su contador.',
    esquema: porcentaje,
    predeterminado: 0,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.bonificacion_diaria',
    descripcion:
      'Parte de la tarifa diaria (en quetzales) que es bonificación incentivo y no entra en la base de la carga laboral. Se exige cuando algún factor es mayor que 0.',
    esquema: montoOpcional,
    predeterminado: null,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.salario_minimo_agricola_diario',
    descripcion:
      'Salario mínimo agrícola diario (en quetzales, sin bonificación). Con valor, se avisa cuando la tarifa sin bonificación queda por debajo.',
    esquema: montoOpcional,
    predeterminado: null,
    niveles: ['empresa', 'instalacion'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.cuotas_de_referencia',
    descripcion:
      'Porcentaje de cuotas patronales con que el reporte «Jornales sin IGSS» estima la cuota que no se paga cuando la empresa no fijó su factor.',
    esquema: porcentaje,
    predeterminado: 12.67,
    niveles: ['instalacion'],
  }),
];
