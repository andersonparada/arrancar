import type {
  LaboresAgregadas,
  LaboresPorAgregar,
  LaborSugerida,
  ListaDeLabores,
} from '../../servicios/tipos-de-labor.api';

/** Lo que muestra la ventana «Agregar las labores de…». */
export interface SeleccionDeLabores {
  abierta: boolean;
  lista: ListaDeLabores;
  /** Nombres marcados, sean labores por crear o unidades por poner. */
  marcadas: string[];
}

export const SIN_SELECCION: SeleccionDeLabores = {
  abierta: false,
  lista: { clave: '', nombre: '', labores: [] },
  marcadas: [],
};

export const seleccionDe = (lista: ListaDeLabores): SeleccionDeLabores => ({
  abierta: true,
  lista,
  marcadas: lista.labores.filter((labor) => labor.marcada).map((labor) => labor.nombre),
});

/** La lista repartida: por crear, a las que se les puede poner la unidad y las que ya están. */
export function repartirLabores({ labores }: ListaDeLabores, puedeEditar: boolean) {
  const nuevas = labores.filter((labor) => labor.estado === 'nueva');
  const sinUnidad = puedeEditar ? labores.filter((labor) => labor.estado === 'ofrecer_unidad') : [];
  const yaEstan = labores.filter((labor) => labor.estado !== 'nueva' && !sinUnidad.includes(labor));
  return { nuevas, sinUnidad, yaEstan };
}

const marcadasEn = (labores: LaborSugerida[], marcadas: string[]): string[] =>
  labores.map((labor) => labor.nombre).filter((nombre) => marcadas.includes(nombre));

/** Lo que se manda: nada sin rubro y ninguna unidad sin permiso de editar. */
export function solicitudDe({ lista, marcadas }: SeleccionDeLabores, puedeEditar: boolean): LaboresPorAgregar {
  const { nuevas, sinUnidad } = repartirLabores(lista, puedeEditar);
  const conRubro = nuevas.filter((labor) => labor.rubroId !== null);
  return { lista: lista.clave, labores: marcadasEn(conRubro, marcadas), unidades: marcadasEn(sinUnidad, marcadas) };
}

const contar = (cantidad: number, uno: string, varios: string): string =>
  `${cantidad} ${cantidad === 1 ? uno : varios}`;

/** El botón dice lo que va a pasar. */
export function textoDelBoton({ labores, unidades }: LaboresPorAgregar): string {
  const agregar = labores.length ? `Agregar ${contar(labores.length, 'labor', 'labores')}` : '';
  const poner = contar(unidades.length, 'unidad', 'unidades');
  if (!unidades.length) return agregar || 'Agregar';
  return agregar ? `${agregar} y poner ${poner}` : `Poner ${poner}`;
}

export function mensajeDeAgregadas({ creadas, conUnidad }: LaboresAgregadas): string {
  const partes = [
    creadas.length
      ? `${creadas.length === 1 ? 'se agregó' : 'se agregaron'} ${contar(creadas.length, 'labor', 'labores')}`
      : '',
    conUnidad.length ? `se puso la unidad a ${contar(conUnidad.length, 'labor', 'labores')}` : '',
  ].filter(Boolean);
  if (!partes.length) return 'No había nada por agregar: ya estaba todo.';
  const texto = partes.join(' y ');
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`;
}

/** La línea bajo el nombre de una labor nueva: a qué rubro carga, cómo se suele pagar y qué hace. */
export const detalleDeLaborNueva = ({ rubro, unidadSugerida, esCosecha, aplicaInsumos }: LaborSugerida): string =>
  [
    rubro,
    unidadSugerida ? `unidad: ${unidadSugerida}` : '',
    esCosecha ? 'es cosecha' : '',
    aplicaInsumos ? 'aplica insumos' : '',
  ]
    .filter(Boolean)
    .join(' · ');

export const impedimentoDe = ({ rubro, rubroId }: LaborSugerida): string | undefined =>
  rubroId ? undefined : `Falta el rubro «${rubro}»: créelo o reactívelo en Rubros.`;
