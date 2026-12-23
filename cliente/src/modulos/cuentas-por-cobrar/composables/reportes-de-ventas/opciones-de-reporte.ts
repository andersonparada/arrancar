import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { ETIQUETA_DEL_MOVIMIENTO } from '../../textos';
import { NOMBRES_DE_ACCION, NOMBRES_DE_REGISTRO } from './nombres-de-valores';

export interface Nombrado {
  id: string;
  nombre: string;
}

const porNombre = (a: { texto: string }, b: { texto: string }): number =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

const conTodos = (todos: string, opciones: OpcionBuscable<string>[]): OpcionBuscable<string>[] => [
  { valor: '', texto: todos },
  ...[...opciones].sort(porNombre),
];

export const opcionesPorNombre = (todos: string, lista: readonly Nombrado[]) =>
  conTodos(
    todos,
    lista.map(({ id, nombre }) => ({ valor: id, texto: nombre })),
  );

const deTextos = (todos: string, textos: Record<string, string>) =>
  conTodos(
    todos,
    Object.entries(textos).map(([valor, texto]) => ({ valor, texto })),
  );

export const OPCIONES_FIJAS = {
  clase: deTextos('Formales y de control', { formal: 'Solo formales', control: 'Solo de control' }),
  estado: deTextos('Todos los estados', {
    pendiente: 'Pendientes',
    regularizada: 'Regularizadas',
    fel_externa: 'Con FEL externa',
    anulada: 'Anuladas',
  }),
  tipo: deTextos('Todos los movimientos', ETIQUETA_DEL_MOVIMIENTO),
  accion: deTextos('Todas las acciones', NOMBRES_DE_ACCION),
  recurso: deTextos('Todos los registros', NOMBRES_DE_REGISTRO),
};
