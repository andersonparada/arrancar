import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { ClienteDelReporte } from '../../servicios/reportes-de-cartera.api';

const porNombre = (a: { texto: string }, b: { texto: string }): number =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

const deTextos = (todos: string, textos: Record<string, string>): OpcionBuscable<string>[] => [
  { valor: '', texto: todos },
  ...Object.entries(textos)
    .map(([valor, texto]) => ({ valor, texto }))
    .sort(porNombre),
];

/** Los clientes por nombre; el inactivo se marca, porque puede seguir debiendo. */
export function opcionesDeClientesDelReporte(
  clientes: ClienteDelReporte[],
  obligatorio: boolean,
): OpcionBuscable<string>[] {
  const opciones = clientes.map(({ id, nombre, activo }) => ({
    valor: id,
    texto: activo ? nombre : `${nombre} (inactivo)`,
  }));
  return [{ valor: '', texto: obligatorio ? 'Elija un cliente' : 'Todos los clientes' }, ...opciones.sort(porNombre)];
}

export const OPCIONES_DE_CLASE: OpcionBuscable<string>[] = [
  { valor: 'todas', texto: 'Formales y de control' },
  { valor: 'formal', texto: 'Solo formales' },
  { valor: 'control', texto: 'Solo de control' },
];

export const OPCIONES_DE_BASE: OpcionBuscable<string>[] = [
  { valor: 'vencimiento', texto: 'Fecha de vencimiento' },
  { valor: 'emision', texto: 'Fecha de emisión' },
];

/** La cuenta de apertura no trae dinero: el reporte la pone en su propia sección. */
const { saldo_inicial: _saldoInicial, cuenta_de_apertura: _apertura, ...FORMAS_COBRADAS } = NOMBRES_DE_FORMA;

export const OPCIONES_DE_FORMA_DEL_REPORTE = deTextos('Todas las formas', { ...FORMAS_COBRADAS, tarjeta: 'Tarjeta' });

export const OPCIONES_DE_MEDIO_DEL_REPORTE = deTextos('Todos los medios', NOMBRES_DE_MEDIO);
