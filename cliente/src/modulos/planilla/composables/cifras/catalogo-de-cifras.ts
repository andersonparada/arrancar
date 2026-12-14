import type { TablaDeCifra } from '../../servicios/cifras-de-la-ley.api';

/** Qué mide una cifra, para mostrarla con su unidad. */
export type UnidadDeCifra = 'porcentaje' | 'dinero' | 'horas' | 'dias' | 'meses';

interface ClaveConocida {
  clave: string;
  etiqueta: string;
  unidad: UnidadDeCifra;
}

/** Los parámetros que acepta el servidor, con su nombre para el operador y su unidad. */
export const CLAVES_DE_PARAMETROS: readonly ClaveConocida[] = [
  { clave: 'igss_laboral_pct', etiqueta: 'IGSS, cuota laboral', unidad: 'porcentaje' },
  { clave: 'igss_patronal_pct', etiqueta: 'IGSS, cuota patronal', unidad: 'porcentaje' },
  { clave: 'irtra_pct', etiqueta: 'IRTRA, aporte patronal', unidad: 'porcentaje' },
  { clave: 'intecap_pct', etiqueta: 'INTECAP, aporte patronal', unidad: 'porcentaje' },
  { clave: 'bonificacion_incentivo_mensual', etiqueta: 'Bonificación incentivo mensual', unidad: 'dinero' },
  { clave: 'recargo_hora_extra_pct', etiqueta: 'Recargo de la hora extra', unidad: 'porcentaje' },
  { clave: 'jornada_total_max_horas', etiqueta: 'Jornada máxima total por día', unidad: 'horas' },
  { clave: 'aguinaldo_pct', etiqueta: 'Aguinaldo', unidad: 'porcentaje' },
  { clave: 'bono_14_pct', etiqueta: 'Bono 14', unidad: 'porcentaje' },
  { clave: 'vacaciones_dias_por_anio', etiqueta: 'Vacaciones, días por año de servicio', unidad: 'dias' },
  {
    clave: 'vacaciones_dias_minimos_trabajados',
    etiqueta: 'Vacaciones, días mínimos trabajados en el año',
    unidad: 'dias',
  },
  {
    clave: 'vacaciones_meses_promedio_agricola',
    etiqueta: 'Vacaciones, meses para el promedio (agrícola)',
    unidad: 'meses',
  },
  {
    clave: 'vacaciones_meses_promedio_general',
    etiqueta: 'Vacaciones, meses para el promedio (general)',
    unidad: 'meses',
  },
  { clave: 'embargo_comun_max_pct', etiqueta: 'Embargo común, tope', unidad: 'porcentaje' },
  { clave: 'embargo_alimentos_max_pct', etiqueta: 'Embargo por alimentos, tope', unidad: 'porcentaje' },
  {
    clave: 'embargo_adicional_con_alimentos_pct',
    etiqueta: 'Embargo adicional cuando hay alimentos',
    unidad: 'porcentaje',
  },
  { clave: 'embargo_total_max_con_alimentos_pct', etiqueta: 'Embargo total con alimentos, tope', unidad: 'porcentaje' },
  {
    clave: 'provision_indemnizacion_fiscal_pct',
    etiqueta: 'Provisión fiscal de indemnización',
    unidad: 'porcentaje',
  },
  { clave: 'umbral_bancarizacion', etiqueta: 'Umbral de bancarización', unidad: 'dinero' },
  { clave: 'contrato_verbal_dias_max', etiqueta: 'Contrato verbal, días máximos', unidad: 'dias' },
  { clave: 'contrato_verbal_obra_monto_max', etiqueta: 'Contrato verbal de obra, monto máximo', unidad: 'dinero' },
];

const porClave = new Map(CLAVES_DE_PARAMETROS.map((c) => [c.clave, c]));

export const etiquetaDeClave = (clave: string): string => porClave.get(clave)?.etiqueta ?? clave;

export const unidadDeClave = (clave: string): UnidadDeCifra => porClave.get(clave)?.unidad ?? 'dias';

/** Las claves para un selector, ordenadas por nombre. */
export const opcionesDeClaves = (): { valor: string; texto: string }[] =>
  CLAVES_DE_PARAMETROS.map((c) => ({ valor: c.clave, texto: c.etiqueta })).sort((a, b) =>
    a.texto.localeCompare(b.texto, 'es'),
  );

export const ACTIVIDADES: Record<string, string> = {
  agricola: 'Actividades agrícolas',
  exportadora_maquila: 'Exportadora y maquila',
  no_agricola: 'Actividades no agrícolas',
};

export const CIRCUNSCRIPCIONES: Record<string, string> = {
  '1': 'Circunscripción 1',
  '2': 'Circunscripción 2',
};

export const COMPARACIONES: Record<string, string> = {
  mayor_o_igual: 'Desde esa antigüedad (la incluye)',
  mayor: 'Más de esa antigüedad (no la incluye)',
};

export const EFECTOS_DE_ASUETO: Record<string, string> = {
  agrega: 'Agrega el asueto',
  quita: 'Quita el asueto',
};

export const APLICA_A_ASUETO: Record<string, string> = {
  todos: 'Todos los trabajadores',
  madres: 'Solo madres trabajadoras',
};

export const SI_NO: Record<string, string> = { no: 'Día completo', si: 'Medio día' };

/** Los 22 departamentos con el código oficial del INE (Soporte no tiene empresa activa, así que no usa el catálogo del servidor). */
export const DEPARTAMENTOS: Record<string, string> = {
  '01': 'Guatemala',
  '02': 'El Progreso',
  '03': 'Sacatepéquez',
  '04': 'Chimaltenango',
  '05': 'Escuintla',
  '06': 'Santa Rosa',
  '07': 'Sololá',
  '08': 'Totonicapán',
  '09': 'Quetzaltenango',
  '10': 'Suchitepéquez',
  '11': 'Retalhuleu',
  '12': 'San Marcos',
  '13': 'Huehuetenango',
  '14': 'Quiché',
  '15': 'Baja Verapaz',
  '16': 'Alta Verapaz',
  '17': 'Petén',
  '18': 'Izabal',
  '19': 'Zacapa',
  '20': 'Chiquimula',
  '21': 'Jalapa',
  '22': 'Jutiapa',
};

export const nombreDeDepartamento = (codigo: string): string => DEPARTAMENTOS[codigo] ?? `Departamento ${codigo}`;

/** Opciones de un catálogo `clave → texto`, ordenadas por texto. */
export const opcionesDe = (catalogo: Record<string, string>): { valor: string; texto: string }[] =>
  Object.entries(catalogo)
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

export interface DatosDePestana {
  tabla: TablaDeCifra;
  texto: string;
  titulo: string;
  descripcion: string;
  agregar: string;
  /** Solo muestra el historial: no hay «lo que rige en una fecha» (los asuetos son cambios sobre el calendario). */
  soloHistorial?: boolean;
}

/** Las cinco tablas, en el orden de las pestañas. */
export const PESTANAS: readonly DatosDePestana[] = [
  {
    tabla: 'parametros',
    texto: 'Cifras',
    titulo: 'Cifras de la ley',
    descripcion: 'Cuotas del IGSS, bonificación, recargos, embargos, aguinaldo y otras cifras que usa el cálculo.',
    agregar: 'Agregar cifra',
  },
  {
    tabla: 'salarios-minimos',
    texto: 'Salarios mínimos',
    titulo: 'Salarios mínimos',
    descripcion: 'Por actividad y circunscripción, según el acuerdo gubernativo del año.',
    agregar: 'Agregar salario mínimo',
  },
  {
    tabla: 'circunscripciones',
    texto: 'Circunscripciones',
    titulo: 'Circunscripción de cada departamento',
    descripcion: 'En qué circunscripción económica está cada departamento.',
    agregar: 'Agregar circunscripción',
  },
  {
    tabla: 'suspension',
    texto: 'Suspensión sin IGSS',
    titulo: 'Escala de suspensión sin IGSS',
    descripcion: 'Cuántos meses de salario cubre el patrono según la antigüedad (Código de Trabajo, art. 67).',
    agregar: 'Cargar escala nueva',
  },
  {
    tabla: 'asuetos',
    texto: 'Asuetos',
    titulo: 'Asuetos que una ley agrega o quita',
    descripcion: 'Cambios al calendario de asuetos del Código de Trabajo. Los de siempre ya los calcula el sistema.',
    agregar: 'Agregar cambio de asueto',
    soloHistorial: true,
  },
];

export const pestanaDe = (tabla: TablaDeCifra): DatosDePestana =>
  PESTANAS.find((p) => p.tabla === tabla) ?? PESTANAS[0]!;
