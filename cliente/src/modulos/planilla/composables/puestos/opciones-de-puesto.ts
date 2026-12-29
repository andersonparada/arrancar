import type { ActividadDeSalarioMinimo } from '../../servicios/datos-patronales.api';
import type {
  ClaseDeTrabajo,
  DestinoDelCosto,
  Jornada,
  NaturalezaDeLaLabor,
  Periodicidad,
  TipoDePago,
  UnidadDelSalario,
} from '../../servicios/puestos.api';

/** Los textos de cada lista del puesto, tal como se ven en los selectores y las fichas. */
export const OPCIONES_DE_TIPO_DE_PAGO: Record<TipoDePago, string> = {
  sueldo: 'Sueldo (mensual, quincenal o semanal)',
  jornal: 'Jornal (por día o por hora)',
  destajo: 'Destajo (por unidad producida)',
  mixto: 'Mixto (jornal y destajo)',
  comision: 'Solo comisión (sin sueldo ni jornal)',
};

export const NOMBRES_CORTOS_DE_TIPO_DE_PAGO: Record<TipoDePago, string> = {
  sueldo: 'Sueldo',
  jornal: 'Jornal',
  destajo: 'Destajo',
  mixto: 'Mixto',
  comision: 'Comisión',
};

export const OPCIONES_DE_PERIODICIDAD: Record<Periodicidad, string> = {
  mensual: 'Mensual',
  quincenal: 'Quincenal',
  catorcenal: 'Catorcenal (cada 14 días)',
  semanal: 'Semanal',
};

export const OPCIONES_DE_UNIDAD: Record<UnidadDelSalario, string> = {
  mes: 'por mes',
  quincena: 'por quincena',
  semana: 'por semana',
  dia: 'por día',
  hora: 'por hora',
};

export const OPCIONES_DE_JORNADA: Record<Jornada, string> = {
  diurna: 'Diurna',
  mixta: 'Mixta',
  nocturna: 'Nocturna',
  parcial: 'Parcial (por horas a la semana)',
};

export const OPCIONES_DE_DESTINO: Record<DestinoDelCosto, string> = {
  administracion: 'Administración',
  ventas: 'Ventas',
  produccion: 'Producción',
};

export const OPCIONES_DE_CLASE: Record<ClaseDeTrabajo, string> = {
  manual: 'Trabajo manual',
  intelectual: 'Trabajo intelectual',
  domestico: 'Trabajo doméstico',
};

export const OPCIONES_DE_NATURALEZA: Record<NaturalezaDeLaLabor, string> = {
  permanente: 'Permanente (todo el año)',
  temporal: 'Temporal (de temporada o por obra)',
};

export const OPCIONES_DE_ACTIVIDAD: Record<ActividadDeSalarioMinimo, string> = {
  agricola: 'Agrícola',
  no_agricola: 'No agrícola',
  exportadora_maquila: 'Exportadora o de maquila',
};

/** Quien cobra por destajo o solo comisión no tiene salario ni unidad. */
export const sinSalarioBase = (tipo: TipoDePago): boolean => tipo === 'destajo' || tipo === 'comision';

/**
 * Las unidades que ofrece el selector según cómo se paga. Es solo una ayuda para no ofrecer lo que el servidor
 * rechazaría: las reglas las valida el servidor.
 */
export function unidadesDelTipoDePago(tipo: TipoDePago): UnidadDelSalario[] {
  if (tipo === 'sueldo') return ['mes', 'quincena', 'semana'];
  if (tipo === 'jornal') return ['dia', 'hora'];
  if (tipo === 'mixto') return ['mes', 'quincena', 'semana', 'dia', 'hora'];
  return [];
}

/** Las opciones de una lista como las pide un selector, en el orden en que se declararon (para las de orden natural). */
export function opcionesEnSuOrden<Valor extends string>(opciones: Record<Valor, string>) {
  return (Object.entries(opciones) as [Valor, string][]).map(([valor, texto]) => ({ valor, texto }));
}

/** Las opciones de una lista como las pide un selector, por nombre. */
export function opcionesPorNombre<Valor extends string>(opciones: Record<Valor, string>) {
  return opcionesEnSuOrden(opciones).sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}

/** La unidad que se queda al cambiar cómo se paga: la misma si todavía sirve, y si no la más usual de ese tipo. */
export function unidadSegunElTipo(unidad: UnidadDelSalario | null, tipo: TipoDePago): UnidadDelSalario | null {
  const admitidas = unidadesDelTipoDePago(tipo);
  if (unidad !== null && admitidas.includes(unidad)) return unidad;
  return admitidas[0] ?? null;
}
