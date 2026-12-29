import type {
  AsuetoSinPagar,
  FechaConHorasSinProducir,
  FechaConRecargos,
  FechaConUnidadesSinSeparar,
  FechaEnDescanso,
  RevisionDeLaPlanilla,
} from '../../servicios/revision.api';

/** Lo que le faltó a una persona en una planilla aprobada; los montos, solo a quien ve montos. */
export interface PagadoDeMenos {
  trabajadorId: string;
  nombre: string;
  asueto: number;
  septimo: number;
  recargo: number;
}

/** Lo que muestra el panel de una planilla sobre asuetos y descansos. */
export interface PanelDeAsuetos {
  fechas: FechaEnDescanso[];
  sinPagar: AsuetoSinPagar[];
  concepto: string | null;
  /** Recargos que quedaron en una fecha común: impiden aprobar. */
  recargos: FechaConRecargos[];
  /** A destajo, horas con recargo sin lo producido. */
  horasSinProducir: FechaConHorasSinProducir[];
  /** Unidades de un medio asueto sin separar. */
  unidadesSinSeparar: FechaConUnidadesSinSeparar[];
  proponerReparto: boolean;
}

const centavos = (monto: string | undefined): number => Math.round(Number(monto ?? 0) * 100);

type DeLaRevision = Pick<
  RevisionDeLaPlanilla,
  | 'diasEnDescanso'
  | 'recargosEnDiaComun'
  | 'asuetosSinPagar'
  | 'conceptoParaElRecargo'
  | 'horasSinProducir'
  | 'unidadesEnMedioAsueto'
  | 'proponerReparto'
>;

const SIN_REVISION = {
  diasEnDescanso: [],
  asuetosSinPagar: [],
  recargosEnDiaComun: [],
  conceptoParaElRecargo: null,
  horasSinProducir: [],
  unidadesEnMedioAsueto: [],
  proponerReparto: false,
};

/** Nulo si no hay nada que mostrar. */
export function panelDeAsuetos(revision: Partial<DeLaRevision> | null = null): PanelDeAsuetos | null {
  const datos = { ...SIN_REVISION, ...revision };
  const { diasEnDescanso: fechas, asuetosSinPagar: sinPagar, recargosEnDiaComun: recargos } = datos;
  const { horasSinProducir, unidadesEnMedioAsueto: unidadesSinSeparar, proponerReparto } = datos;
  const listas = [fechas, sinPagar, recargos, horasSinProducir, unidadesSinSeparar];
  if (listas.every((lista) => lista.length === 0)) return null;
  const destajo = { horasSinProducir, unidadesSinSeparar, proponerReparto };
  return { fechas, sinPagar, recargos, concepto: datos.conceptoParaElRecargo, ...destajo };
}

/** Una fila por persona: el asueto y el séptimo que faltan y el recargo de sus días comunes. */
export function pagadoDeMenos({ fechas, sinPagar }: Pick<PanelDeAsuetos, 'fechas' | 'sinPagar'>): PagadoDeMenos[] {
  const filas = new Map<string, PagadoDeMenos>();
  const filaDe = ({ trabajadorId, nombre }: { trabajadorId: string; nombre: string }) => {
    const fila = filas.get(trabajadorId) ?? { trabajadorId, nombre, asueto: 0, septimo: 0, recargo: 0 };
    filas.set(trabajadorId, fila);
    return fila;
  };
  for (const persona of sinPagar) {
    const fila = filaDe(persona);
    fila.asueto += centavos(persona.asueto);
    fila.septimo += centavos(persona.septimo);
  }
  for (const persona of fechas.flatMap(({ personas }) => personas)) {
    filaDe(persona).recargo += centavos(persona.diferencia);
  }
  return [...filas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** «faltaron Q 213.33: asueto Q 128.00, séptimo Q 21.33 y recargo Q 64.00»; vacío sin montos. */
export function textoDeLoQueFalto(fila: PagadoDeMenos, formatear: (monto: string) => string): string {
  const partes = (['asueto', 'septimo', 'recargo'] as const)
    .filter((clave) => fila[clave] > 0)
    .map((clave) => `${clave === 'septimo' ? 'séptimo' : clave} ${formatear((fila[clave] / 100).toFixed(2))}`);
  if (partes.length === 0) return '';
  const total = formatear(((fila.asueto + fila.septimo + fila.recargo) / 100).toFixed(2));
  const enLista = partes.length === 1 ? partes[0]! : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
  return `faltaron ${total} (${enLista})`;
}

/** Qué hacer: el asueto y el séptimo los paga la complementaria sola; el recargo se anota como monto. */
export function comoSePaga({ sinPagar, fechas, concepto }: PanelDeAsuetos): string[] {
  const pasos = ['Esta planilla no se recalcula: cree su complementaria.'];
  if (sinPagar.length) {
    pasos.push('El asueto y el séptimo que faltan los calcula ella sola, también a quien no trabajó.');
  }
  if (fechas.length) {
    const con = concepto
      ? `con el concepto «${concepto}»`
      : 'con un concepto de monto fijo de salario extraordinario (si no lo tiene, créelo en Conceptos)';
    const septimo = 'Si es de un asueto, ella suma además al séptimo lo que ese recargo lo suba.';
    pasos.push(`El recargo anótelo en ella como un monto ${con}, con la fecha de ese día. ${septimo}`);
  }
  return pasos;
}
