/** «¿Qué pasó con lo que devuelve?», de lo que se hace al momento de venderlo (`PRODUCCION.md` §8.3). Sin Vue. */
import type {
  DatosParaDevolver,
  DestinoDeLoHecho,
  LineaParaDevolver,
  PerdidaDeLoDevuelto,
} from '../../servicios/devoluciones-de-venta.api';
import type { CausaDeMerma, IngredienteAlMomento } from '../../servicios/tipos-de-mercaderia';
import { causasPropias, type CausasPorIngrediente } from '../causas-por-ingrediente';
import { cantidadDe, componentesDe, lineasVisibles, type CantidadesEscritas } from './cuentas-de-devolucion';

export const DESTINOS_DE_LO_HECHO: { valor: DestinoDeLoHecho; texto: string; ayuda: string; resumen: string }[] = [
  {
    valor: 'no_preparado',
    texto: 'No se había preparado',
    ayuda: 'Los ingredientes vuelven a la bodega.',
    resumen: 'no se había preparado, vuelven sus ingredientes',
  },
  {
    valor: 'perdido',
    texto: 'Se preparó y se perdió',
    ayuda: 'Queda como faltante; lo autoriza otra persona.',
    resumen: 'se preparó y se perdió',
  },
  {
    valor: 'consumido',
    texto: 'El cliente se lo comió o se lo quedó',
    ayuda: 'No vuelve nada a la bodega.',
    resumen: 'el cliente se lo comió o se lo quedó, no vuelve nada a la bodega',
  },
];

export interface PerdidaEscrita {
  /** Siempre merma: así lo entienden las piezas que comparte con la anulación. */
  causa: 'merma';
  causaConcreta: CausaDeMerma;
  porIngrediente: CausasPorIngrediente;
  soporteNumero: string;
}

export interface LoHechoEscrito {
  /** Lo contestado por línea; sin contestar, no está. */
  destinos: Record<string, DestinoDeLoHecho>;
  perdida: PerdidaEscrita;
}

export const loHechoSinContestar = (): LoHechoEscrito => ({
  destinos: {},
  perdida: { causa: 'merma', causaConcreta: 'sin_causa_exceptuada', porIngrediente: {}, soporteNumero: '' },
});

/** De lo que vuelve de una línea, lo que hay que preguntar: ella misma o, en un combo, sus componentes. */
export function preguntasDeLaLinea(
  datos: DatosParaDevolver,
  linea: LineaParaDevolver,
  escritas: CantidadesEscritas,
): LineaParaDevolver[] {
  if ((cantidadDe(linea, escritas) ?? 0) <= 0) return [];
  return [linea, ...componentesDe(datos, linea)].filter((una) => una.seHaceAlVender);
}

type Edicion = CantidadesEscritas & LoHechoEscrito;

const preguntadas = (datos: DatosParaDevolver, edicion: Edicion) =>
  lineasVisibles(datos).flatMap((linea) => preguntasDeLaLinea(datos, linea, edicion));

export function erroresDeLoHecho(datos: DatosParaDevolver, edicion: Edicion): Record<string, string> {
  const sinContestar = preguntadas(datos, edicion).filter((linea) => !edicion.destinos[linea.lineaId]);
  return Object.fromEntries(
    sinContestar.map((linea) => [`destino:${linea.lineaId}`, `Diga qué pasó con «${linea.descripcion}».`]),
  );
}

const perdidas = (datos: DatosParaDevolver, edicion: Edicion) =>
  preguntadas(datos, edicion).filter((linea) => edicion.destinos[linea.lineaId] === 'perdido');

export const hayPerdida = (datos: DatosParaDevolver, edicion: Edicion): boolean => perdidas(datos, edicion).length > 0;

/** Los ingredientes de lo perdido, una vez cada uno y por nombre. */
export function ingredientesPerdidos(datos: DatosParaDevolver, edicion: Edicion): IngredienteAlMomento[] {
  const todos = perdidas(datos, edicion).flatMap((linea) => linea.ingredientes ?? []);
  const unicos = new Map(todos.map((ingrediente) => [ingrediente.articuloId, ingrediente]));
  return [...unicos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Lo que se manda de la pérdida; sin nada perdido, nada. */
export function perdidaPedida(
  datos: DatosParaDevolver,
  edicion: Edicion,
  soporteArchivoId: string | null,
): { perdida?: PerdidaDeLoDevuelto } {
  if (!hayPerdida(datos, edicion)) return {};
  const { causaConcreta, porIngrediente, soporteNumero } = edicion.perdida;
  const propias = causasPropias(porIngrediente, causaConcreta, ingredientesPerdidos(datos, edicion));
  return {
    perdida: {
      causa: causaConcreta,
      ...(propias.length > 0 && { causasPorArticulo: propias }),
      soporteNumero: soporteNumero.trim() || null,
      soporteArchivoId,
    },
  };
}

/** «Banana split: se preparó y se perdió.», para confirmar y para quien autoriza. */
export function resumenDeLoHecho(datos: DatosParaDevolver, edicion: Edicion): string[] {
  return preguntadas(datos, edicion).flatMap((linea) => {
    const destino = DESTINOS_DE_LO_HECHO.find((d) => d.valor === edicion.destinos[linea.lineaId]);
    return destino ? [`${linea.descripcion}: ${destino.resumen}.`] : [];
  });
}
