import type { OpcionDeFiltro } from './tipos-de-reporte';

export const ETIQUETAS_DE_ESTADO: Record<string, string> = {
  en_construccion: 'En construcción',
  en_uso: 'En uso',
  dado_de_baja: 'Dado de baja',
};

export const ETIQUETAS_DE_TIPO: Record<string, string> = {
  activo: 'Activo fijo',
  bien_de_control: 'Bien de control',
  de_terceros: 'De terceros',
};

export const ETIQUETAS_DE_MOVIMIENTO: Record<string, string> = {
  alta: 'Alta',
  costo: 'Costo',
  mejora: 'Mejora',
  cambio_de_matricula: 'Cambio de matrícula',
  traslado: 'Traslado',
  baja: 'Baja',
  venta: 'Venta',
};

const TODOS: OpcionDeFiltro = { valor: '', texto: 'Todos' };

/** Las opciones de un selector a partir de sus etiquetas, con «Todos» al principio (el orden es el del reporte). */
export function opcionesDeEtiquetas(etiquetas: Record<string, string>, textoDeTodos = 'Todos'): OpcionDeFiltro[] {
  return [{ ...TODOS, texto: textoDeTodos }, ...Object.entries(etiquetas).map(([valor, texto]) => ({ valor, texto }))];
}

export const etiquetaDe = (etiquetas: Record<string, string>, valor: string): string => etiquetas[valor] ?? valor;
