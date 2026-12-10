import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Rubro } from '../../servicios/rubros.api';

/** Los rubros activos por nombre; pide elegir uno. */
export const opcionesDeRubros = (rubros: Rubro[]): OpcionDeRegistro[] => [
  { valor: null, texto: 'Elija el rubro' },
  ...rubros
    .filter(({ activo }) => activo)
    .map(({ id, nombre }) => ({ valor: id, texto: nombre }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];

/** A dónde se carga el costo: a un ciclo o a la bolsa común de una localidad. */
export const OPCIONES_DE_DESTINO: Array<{ valor: 'ciclo' | 'bolsa'; texto: string }> = [
  { valor: 'ciclo', texto: 'A un ciclo' },
  { valor: 'bolsa', texto: 'Costo común de la finca (bolsa de una localidad)' },
];

/** El texto de la opción elegida; «—» si no hay ninguna. */
export const textoDeOpcion = (opciones: OpcionDeRegistro[], valor: string | null): string =>
  opciones.find((opcion) => opcion.valor === valor)?.texto ?? '—';
