import type { CosechaDelDia } from './cosechas-por-contrato.js';
import type { PapelDeProducto } from './productos-de-cultivo.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Lo que las cosechas vigentes de un ciclo anotaron de un artículo en un día y una parcela, con su papel. */
export interface RenglonCosechado {
  articuloId: string;
  papel: PapelDeProducto;
  fecha: string;
  /** Nula si la cosecha no dice de qué parcela salió. */
  parcelaId: string | null;
  cantidad: string;
}

/** Un artículo que el ciclo cosechó: lo de cada día y parcela, y el papel con que se cosechó. */
export interface ArticuloCosechado {
  papel: PapelDeProducto;
  dias: CosechaDelDia[];
}

/** Con varios papeles en el ciclo vale como principal si alguno lo es, y como subproducto solo si todos lo son. */
function papelDe(papeles: readonly PapelDeProducto[]): PapelDeProducto {
  if (papeles.includes('principal')) return 'principal';
  return papeles.every((papel) => papel === 'subproducto') ? 'subproducto' : 'coproducto';
}

function porDiaYParcela(renglones: readonly RenglonCosechado[]): CosechaDelDia[] {
  const dias = new Map<string, { fecha: string; parcelaId: string | null; total: bigint }>();
  for (const { fecha, parcelaId, cantidad } of renglones) {
    const clave = `${fecha} ${parcelaId ?? ''}`;
    const total = (dias.get(clave)?.total ?? 0n) + cantidadEnDiezmilesimas(cantidad);
    dias.set(clave, { fecha, parcelaId, total });
  }
  return [...dias]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, { fecha, parcelaId, total }]) => ({ fecha, parcelaId, cantidad: aTexto(total) }));
}

/** Lo cosechado en el ciclo, por artículo: sale de las cosechas y no del catálogo del cultivo de hoy. */
export function cosechadoPorArticulo(renglones: readonly RenglonCosechado[]): Map<string, ArticuloCosechado> {
  const porArticulo = new Map<string, RenglonCosechado[]>();
  for (const renglon of renglones)
    porArticulo.set(renglon.articuloId, [...(porArticulo.get(renglon.articuloId) ?? []), renglon]);
  return new Map(
    [...porArticulo].map(([articuloId, suyos]) => [
      articuloId,
      { papel: papelDe(suyos.map(({ papel }) => papel)), dias: porDiaYParcela(suyos) },
    ]),
  );
}

/** La fecha de la última cosecha de cualquier artículo; nula si no hay. */
export function ultimaCosecha(cosechado: ReadonlyMap<string, ArticuloCosechado>): string | null {
  const fechas = [...cosechado.values()].flatMap(({ dias }) => dias.map(({ fecha }) => fecha));
  return fechas.sort().at(-1) ?? null;
}

/**
 * Lo cosechado que dice que hay de qué sacar la renta de un contrato: cualquier artículo menos los subproductos, salvo
 * que el subproducto sea el del contrato. Solo sirve para saber si hubo algo: mezcla artículos y unidades.
 */
export function cosechasQueCuentan(
  cosechado: ReadonlyMap<string, ArticuloCosechado>,
  articuloDelContrato: string | null,
): CosechaDelDia[] {
  return [...cosechado]
    .filter(([articuloId, { papel }]) => papel !== 'subproducto' || articuloId === articuloDelContrato)
    .flatMap(([, { dias }]) => dias);
}
