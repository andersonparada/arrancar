import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { OPCIONES_DE_PERIODO_ANTERIOR, PRESTACIONES_DE_FINIQUITO } from './dominio/calculo/finiquito/tipos.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/**
 * Los ajustes de la liquidación de fin de relación o de temporada (`docs/modulos/diseno-planilla.md` §23.4.6 y §23.7.6).
 * Cada valor es el predeterminado del diseño; los que cambian lo que se paga son auditados.
 */
export const configuracionDeFiniquito: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.finiquito.habilitado',
    descripcion:
      'Si la empresa liquida en Arrancar a quienes terminan su relación (fin de temporada, renuncia, despido). Apagado, la liquidación se hace fuera de Arrancar y la constancia firmada se guarda aparte.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.finiquito.prestaciones',
    descripcion:
      'Las prestaciones que calcula el finiquito: aguinaldo, bono_14 y vacaciones (cualquier subconjunto). Lo excluido se liquida fuera de ese documento.',
    esquema: z.array(z.enum(PRESTACIONES_DE_FINIQUITO)).max(PRESTACIONES_DE_FINIQUITO.length),
    predeterminado: [...PRESTACIONES_DE_FINIQUITO],
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.finiquito.base_de_aguinaldo_y_bono14',
    descripcion:
      'Base del aguinaldo y del Bono 14 de quien tiene sueldo fijo: el mayor entre el salario vigente y el promedio del período (predeterminado), o el promedio para todos. Jornal, destajo y mixto siempre usan el promedio.',
    esquema: z.enum(['max_vigente_o_promedio', 'promedio_para_todos']),
    predeterminado: 'max_vigente_o_promedio',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.finiquito.periodo_anterior',
    descripcion:
      'Qué se presume del aguinaldo y el Bono 14 del período anterior cuando falta prueba de si se pagó. Con «ventana_o_historial» (predeterminado) se calcula si la fecha de fin cae en su ventana de pago (aguinaldo: 1 de diciembre a 31 de enero; Bono 14: 1 a 15 de julio) o si el sistema tiene el historial; con «siempre» se calcula siempre; con «solo_ventana», solo dentro de la ventana. Lo que no se calcula se avisa y se corrige con el ajuste de línea.',
    esquema: z.enum(OPCIONES_DE_PERIODO_ANTERIOR),
    predeterminado: 'ventana_o_historial',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.finiquito.divisor_anual',
    descripcion:
      'Días del año con que se prorratea el tiempo del período: 365 (predeterminado, práctica del MINTRAB) o 360. Los dos cuentan días calendario, nunca meses de 30.',
    esquema: z.union([z.literal(365), z.literal(360)]),
    predeterminado: 365,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.finiquito.dias_para_pagar',
    descripcion:
      'Días después de la fecha de fin que la empresa se da para pagar el finiquito; pasados, la ficha avisa que está sin pagar.',
    esquema: z.number().int().min(0).max(30),
    predeterminado: 0,
    niveles: NIVELES,
    publica: false,
    auditada: false,
  }),
  definirConfiguracion({
    clave: 'planilla.vacaciones.empresa_agricola_art_134',
    descripcion:
      'Si la empresa es agrícola o ganadera (CT art. 134): el salario de las vacaciones se promedia con los últimos 3 meses; si no, con los últimos 12. «Según la condición» decide por la actividad de la última condición de cada persona.',
    esquema: z.enum(['si', 'no', 'segun_condicion']),
    predeterminado: 'segun_condicion',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.prestaciones.tolerar_ultimo_mes_del_periodo',
    descripcion:
      'Si un pago de aguinaldo o de Bono 14 hecho en el último mes del período se compara con lo que corresponde al período completo (predeterminado). Apagado, el aviso de pago de más sale siempre que se pase de lo ganado a la fecha del pago.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: false,
  }),
  definirConfiguracion({
    clave: 'planilla.vacaciones.goce_partido',
    descripcion:
      'Vacaciones partidas (CT art. 136): con «pedir_motivo» (predeterminado) desde la segunda parte del año se escribe el motivo; con «impedir_tercera», además, no se admite una tercera.',
    esquema: z.enum(['pedir_motivo', 'impedir_tercera']),
    predeterminado: 'pedir_motivo',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.vacaciones.diario_tras_aumento',
    descripcion:
      'El salario de un día de vacaciones de quien no tiene sueldo fijo, tras un aumento: el promedio de la ley (predeterminado, con aviso) o el mayor entre el promedio y lo pactado hoy. Nunca baja del salario mínimo.',
    esquema: z.enum(['promedio', 'el_mayor']),
    predeterminado: 'promedio',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
];
