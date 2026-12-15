import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Ciclo } from '../../servicios/ciclos.api';
import type { Destino } from '../../servicios/destinos.api';
import type { Plantacion } from '../../servicios/plantaciones.api';
import type { Variedad } from '../../servicios/variedades.api';

const SIN_ELEGIR: OpcionDeRegistro = { valor: null, texto: 'Sin elegir' };

const porTexto = (a: OpcionDeRegistro, b: OpcionDeRegistro): number => a.texto.localeCompare(b.texto, 'es');

/** Las opciones por nombre; la primera es la de no elegir ninguna (o pide elegir, si el dato es obligatorio). */
function opcionesPorNombre(opciones: OpcionDeRegistro[], inicial: OpcionDeRegistro): OpcionDeRegistro[] {
  return [inicial, ...[...opciones].sort(porTexto)];
}

/** Los estados para filtrar una lista: todos, o uno. */
export const opcionesDeFiltroDeEstado = (estados: Record<string, string>): OpcionDeRegistro[] => [
  { valor: null, texto: 'Todos los estados' },
  ...Object.entries(estados).map(([valor, texto]) => ({ valor, texto })),
];

/** Las localidades por nombre. */
export const opcionesDeLocalidades = (localidades: { id: string; nombre: string }[]): OpcionDeRegistro[] =>
  opcionesPorNombre(
    localidades.map(({ id, nombre }) => ({ valor: id, texto: nombre })),
    { valor: null, texto: 'Elija una localidad' },
  );

/** Las variedades activas del cultivo y la que ya tiene el registro (aunque esté inactiva), por nombre. */
export const opcionesDeVariedades = (variedades: Variedad[], actual: string | null): OpcionDeRegistro[] =>
  opcionesPorNombre(
    variedades
      .filter(({ activo, id }) => activo || id === actual)
      .map(({ id, nombre, activo }) => ({ valor: id, texto: activo ? nombre : `${nombre} (inactiva)` })),
    SIN_ELEGIR,
  );

/** Los destinos activos y el que ya tiene el registro (aunque esté inactivo), por nombre. */
export const opcionesDeDestinos = (destinos: Destino[], actual: string | null): OpcionDeRegistro[] =>
  opcionesPorNombre(
    destinos
      .filter(({ activo, id }) => activo || id === actual)
      .map(({ id, nombre, activo }) => ({ valor: id, texto: activo ? nombre : `${nombre} (inactivo)` })),
    SIN_ELEGIR,
  );

/** Las plantaciones que no están retiradas, por código. */
export const opcionesDePlantaciones = (plantaciones: Plantacion[]): OpcionDeRegistro[] =>
  opcionesPorNombre(
    plantaciones
      .filter(({ estado }) => estado !== 'retirada' && estado !== 'perdida')
      .map(({ id, codigo, cultivoNombre }) => ({ valor: id, texto: `${codigo} · ${cultivoNombre}` })),
    { valor: null, texto: 'Elija una plantación' },
  );

/** Los ciclos abiertos a los que se puede asociar otro (nunca él mismo), por nombre. */
export const opcionesDeCiclosPrincipales = (ciclos: Ciclo[], propio: string | null): OpcionDeRegistro[] =>
  opcionesPorNombre(
    ciclos
      .filter(({ id, estado }) => id !== propio && (estado === 'planificado' || estado === 'en_curso'))
      .map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` })),
    { valor: null, texto: 'Ninguno: es un ciclo principal' },
  );

/** Los ciclos de los que se puede copiar el presupuesto (cualquiera menos el propio y los anulados), por nombre. */
export const opcionesDeCiclosParaCopiar = (ciclos: Ciclo[], propio: string): OpcionDeRegistro[] =>
  opcionesPorNombre(
    ciclos
      .filter(({ id, estado }) => id !== propio && estado !== 'anulado')
      .map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` })),
    { valor: null, texto: 'Elija un ciclo' },
  );
