import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { FilaComparativa, ParDeImportes, SeccionComparativa } from '../servicios/estados.api';

/** Lo que se pide para ver un estado: un corte, un rango de fechas o un ejercicio. */
export type TipoDeFiltro = 'corte' | 'rango' | 'ejercicio';

export type ClaveDeEstado = 'balance' | 'resultados' | 'flujo' | 'patrimonio' | 'inventarios';

export interface DefinicionDeEstado {
  clave: ClaveDeEstado;
  ruta: string;
  titulo: string;
  descripcion: string;
  filtro: TipoDeFiltro;
}

export const DEFINICIONES_DE_ESTADOS: Record<ClaveDeEstado, DefinicionDeEstado> = {
  balance: {
    clave: 'balance',
    ruta: 'balance-general',
    titulo: 'Balance general',
    descripcion: 'Lo que la empresa tiene, debe y vale a una fecha, comparado con la misma fecha del año anterior.',
    filtro: 'corte',
  },
  resultados: {
    clave: 'resultados',
    ruta: 'estado-de-resultados',
    titulo: 'Estado de resultados',
    descripcion: 'Ingresos, costos y gastos de un período, comparados con el mismo período del año anterior.',
    filtro: 'rango',
  },
  flujo: {
    clave: 'flujo',
    ruta: 'flujo-de-efectivo',
    titulo: 'Flujo de efectivo',
    descripcion: 'De dónde vino y a dónde fue el efectivo en un período (método indirecto).',
    filtro: 'rango',
  },
  patrimonio: {
    clave: 'patrimonio',
    ruta: 'cambios-en-el-patrimonio',
    titulo: 'Cambios en el patrimonio',
    descripcion: 'Cómo se movió cada rubro del patrimonio durante el ejercicio.',
    filtro: 'ejercicio',
  },
  inventarios: {
    clave: 'inventarios',
    ruta: 'libro-de-inventarios',
    titulo: 'Libro de Inventarios',
    descripcion: 'El inventario inicial y el balance detallado cuenta por cuenta al cierre del ejercicio.',
    filtro: 'ejercicio',
  },
};

/** Lo que se escribe en los filtros: fechas `AAAA-MM-DD` y el año del ejercicio. */
export interface FiltrosDeEstado {
  corte: string;
  desde: string;
  hasta: string;
  ejercicio: number;
}

/** La fecha de hoy como `AAAA-MM-DD` en la hora local. */
export function fechaLocal(ahora: Date): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

/** Lo que se ve al abrir: corte y fin de rango hoy, el rango desde el 1 de enero y el ejercicio de hoy. */
export function filtrosIniciales(hoy: string): FiltrosDeEstado {
  const año = Number(hoy.slice(0, 4));
  return { corte: hoy, desde: `${año}-01-01`, hasta: hoy, ejercicio: año };
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Por qué todavía no se puede pedir el estado, o `null` si ya se puede. */
export function errorDeLosFiltros(tipo: TipoDeFiltro, filtros: FiltrosDeEstado): string | null {
  if (tipo === 'corte') return FECHA.test(filtros.corte) ? null : 'Elija la fecha de corte.';
  if (tipo === 'ejercicio') return filtros.ejercicio ? null : 'Elija el ejercicio.';
  if (!FECHA.test(filtros.desde) || !FECHA.test(filtros.hasta)) return 'Elija las dos fechas del período.';
  return filtros.desde > filtros.hasta ? 'La fecha inicial no puede ser posterior a la final.' : null;
}

/** Los ejercicios que se ofrecen: del actual hacia atrás, del más reciente al más antiguo. */
export function ejerciciosParaElegir(añoActual: number, cantidad = 8): { valor: number; texto: string }[] {
  return Array.from({ length: cantidad }, (_, i) => ({ valor: añoActual - i, texto: String(añoActual - i) }));
}

/** Las líneas del encabezado impreso: el período y el marco con el que se preparó. */
export function lineasDeImpresion(tipo: TipoDeFiltro, filtros: FiltrosDeEstado, rotulo: string | null): string[] {
  const periodo = {
    corte: `Al ${formatearFecha(filtros.corte)}`,
    rango: `Del ${formatearFecha(filtros.desde)} al ${formatearFecha(filtros.hasta)}`,
    ejercicio: `Ejercicio ${filtros.ejercicio}`,
  }[tipo];
  return rotulo ? [periodo, rotulo] : [periodo];
}

/** Una fila de una tabla comparativa: una sección (con su total), un rubro o un total aparte. */
export interface FilaDeTabla {
  clave: string;
  nombre: string;
  actual: string;
  anterior: string;
  nivel: 'seccion' | 'rubro' | 'total';
}

const dePar = (nivel: FilaDeTabla['nivel'], clave: string, fila: { nombre: string } & ParDeImportes): FilaDeTabla => ({
  clave,
  nombre: fila.nombre,
  actual: fila.actual,
  anterior: fila.anterior,
  nivel,
});

/** Una sección con su total y debajo sus rubros. */
export function filasDeSeccion(seccion: SeccionComparativa): FilaDeTabla[] {
  return [
    dePar('seccion', seccion.clave, seccion),
    ...seccion.filas.map((fila) => dePar('rubro', `${seccion.clave}.${fila.clave}`, fila)),
  ];
}

/** Un total que no es una sección (total del activo, utilidad neta, efectivo al final…). */
export const filaDeTotal = (clave: string, nombre: string, par: ParDeImportes): FilaDeTabla =>
  dePar('total', clave, { nombre, ...par });

/** El orden en que se leen las secciones y las utilidades del estado de resultados. */
const ORDEN_DE_RESULTADOS = [
  'ingresos',
  'costos',
  'utilidad_bruta',
  'gastos_de_operacion',
  'utilidad_de_operacion',
  'otros',
  'utilidad_antes_del_isr',
  'impuesto',
  'utilidad_neta',
];

/** Secciones y utilidades en el orden en que se leen; lo que no se conoce va al final. */
export function filasDeResultados(secciones: SeccionComparativa[], utilidades: FilaComparativa[]): FilaDeTabla[] {
  const posicion = (clave: string): number => {
    const lugar = ORDEN_DE_RESULTADOS.indexOf(clave);
    return lugar === -1 ? ORDEN_DE_RESULTADOS.length : lugar;
  };
  const bloques = [
    ...secciones.map((seccion) => ({ clave: seccion.clave, filas: filasDeSeccion(seccion) })),
    ...utilidades.map((u) => ({ clave: u.clave, filas: [filaDeTotal(u.clave, u.nombre, u)] })),
  ];
  return bloques.sort((a, b) => posicion(a.clave) - posicion(b.clave)).flatMap((bloque) => bloque.filas);
}

/** Si el sistema no pudo cuadrar el estado, lo que debe decirle al operador (nunca se corrige en el cliente). */
export function avisoDeDescuadre(cuadra: boolean, queNoCuadra: string): string | null {
  return cuadra
    ? null
    : `${queNoCuadra} Revise las partidas del período y los enlaces de las cuentas; si sigue igual, avise a su contador.`;
}

/** El título de una columna comparada: una fecha de corte o un período. */
export function etiquetaDePeriodo(desde: string | null, hasta: string): string {
  return desde === null ? formatearFecha(hasta) : `${formatearFecha(desde)} al ${formatearFecha(hasta)}`;
}
