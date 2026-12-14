import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ActivoParaLabor } from '../../servicios/activos-para-labores.api';
import type { Ciclo } from '../../servicios/ciclos.api';
import type { CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';
import type { Jornalero } from '../../servicios/jornaleros.api';
import type { CamposRecientes } from '../../servicios/labores.api';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';

/** Cuántas labores se ofrecen como fichas, para registrar con un toque. */
export const LABORES_EN_FICHAS = 6;

const porTexto = (a: OpcionDeRegistro, b: OpcionDeRegistro): number => a.texto.localeCompare(b.texto, 'es');

const ordenadas = (opciones: OpcionDeRegistro[], vacia: string): OpcionDeRegistro[] => [
  { valor: null, texto: vacia },
  ...[...opciones].sort(porTexto),
];

/** Las labores que se ven como fichas: las que el usuario más usó, y si no usó ninguna, las primeras por nombre. */
export function tiposEnFichas(
  recientes: CamposRecientes['tiposDeLabor'],
  todos: TipoDeLabor[],
  limite = LABORES_EN_FICHAS,
): { id: string; nombre: string }[] {
  const activos = todos.filter(({ activo }) => activo);
  const usados = recientes.flatMap(({ id }) => activos.filter((tipo) => tipo.id === id));
  const resto = [...activos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const elegidos = [...usados, ...resto.filter((tipo) => !usados.includes(tipo))];
  return elegidos.slice(0, limite).map(({ id, nombre }) => ({ id, nombre }));
}

/** Todas las labores activas por nombre, para elegir una que no está entre las fichas. */
export const opcionesDeTiposDeLabor = (todos: TipoDeLabor[]): OpcionDeRegistro[] =>
  ordenadas(
    todos.filter(({ activo }) => activo).map(({ id, nombre }) => ({ valor: id, texto: nombre })),
    'Otra labor…',
  );

/** Los ciclos abiertos por nombre; si el servidor no entrega ninguno, los que usó hace poco. */
export function opcionesDeCiclosParaLabor(
  abiertos: CicloParaLabor[],
  recientes: CamposRecientes['ciclos'],
): OpcionDeRegistro[] {
  const origen = abiertos.length ? abiertos : recientes;
  return ordenadas(
    origen.map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` })),
    'Elija el ciclo',
  );
}

/** Las parcelas del ciclo elegido; «Todo el ciclo» es no decir una en particular. */
export const opcionesDeParcelasDelCiclo = (ciclo: CicloParaLabor | undefined): OpcionDeRegistro[] => [
  { valor: null, texto: 'Todo el ciclo' },
  ...(ciclo?.parcelas ?? [])
    .map(({ parcelaId, parcelaCodigo, parcelaNombre }) => ({
      valor: parcelaId,
      texto: `${parcelaCodigo} · ${parcelaNombre}`,
    }))
    .sort(porTexto),
];

/** Los jornaleros activos por nombre, con su afiliación a la vista; los ya elegidos en otro renglón no se repiten. */
export function opcionesDeJornaleros(jornaleros: Jornalero[], yaElegidos: (string | null)[]): OpcionDeRegistro[] {
  return ordenadas(
    jornaleros
      .filter(({ activo, id }) => activo && !yaElegidos.includes(id))
      .map(({ id, nombre, afiliadoIgss }) => ({ valor: id, texto: afiliadoIgss ? nombre : `${nombre} (sin IGSS)` })),
    'Elija el jornalero',
  );
}

/** Las máquinas: los activos en uso por descripción. */
export const opcionesDeMaquinas = (activos: ActivoParaLabor[]): OpcionDeRegistro[] =>
  ordenadas(
    activos
      .filter(({ estado }) => estado === 'en_uso')
      .map(({ id, codigo, descripcion }) => ({ valor: id, texto: `${descripcion} (${codigo})` })),
    'Sin máquina',
  );

/** Todos los ciclos (menos los anulados) por nombre, para filtrar la lista de labores. */
export const opcionesDeFiltroDeCiclo = (ciclos: Ciclo[]): OpcionDeRegistro[] =>
  ordenadas(
    ciclos
      .filter(({ estado }) => estado !== 'anulado')
      .map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` })),
    'Todos los ciclos',
  );
