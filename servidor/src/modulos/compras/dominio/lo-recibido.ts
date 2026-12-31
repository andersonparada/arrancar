import { aDiezmilesimas, deDiezmilesimas } from './cantidades.js';
import { OrdenInvalida, OrdenNoEditable } from './errores.js';

/** Una línea ya guardada, con lo que ha llegado de ella (lo devuelto antes de la factura ya restado). */
export interface LineaConRecibido {
  id?: string | null;
  cantidad: string;
  cantidadCerrada: string;
  recibida: string;
  /** Lo que cobran las facturas ligadas. */
  facturada?: string;
  precioUnitario?: string | null;
  precioConIva?: boolean;
  articuloId: string | null;
  unidadId: string | null;
  tipo: string;
  destinoDelCosto: string;
}

/** Qué líneas tienen algún recibo, aunque esté anulado, y si queda alguno vigente. */
export interface ReferenciasDeRecepciones {
  lineas: ReadonlySet<string>;
  vigentes: boolean;
  /** Las que tienen una factura ligada vigente, y las que tuvieron alguna. */
  facturadas?: ReadonlySet<string>;
  conFacturas?: boolean;
}

type Cantidades = Pick<LineaConRecibido, 'cantidad' | 'cantidadCerrada' | 'recibida'>;

/** Lo que todavía se espera de una línea; nunca negativo, aunque haya llegado de más. */
export function pendienteDe({ cantidad, cantidadCerrada, recibida }: Cantidades): bigint {
  const falta = aDiezmilesimas(cantidad) - aDiezmilesimas(cantidadCerrada) - aDiezmilesimas(recibida);
  return falta > 0n ? falta : 0n;
}

/** Cuánto queda marcado como «ya no se espera» al cerrar lo pendiente de una línea. */
export const cerradaAlCerrar = (linea: Cantidades): string =>
  deDiezmilesimas(aDiezmilesimas(linea.cantidadCerrada) + pendienteDe(linea));

interface Encabezado {
  proveedorId: string;
  moneda: string;
}

interface Correccion {
  anterior: Encabezado & { lineas: readonly (LineaConRecibido & { id: string })[] };
  nueva: Encabezado & { lineas: readonly Omit<LineaConRecibido, 'recibida' | 'cantidadCerrada' | 'facturada'>[] };
  recepciones: ReferenciasDeRecepciones;
}

type Anterior = Correccion['anterior']['lineas'][number];
type Nueva = Correccion['nueva']['lineas'][number];

const QUE_NO_CAMBIA = ['articuloId', 'unidadId', 'tipo', 'destinoDelCosto'] as const;

function exigirIdsPropios({ anterior, nueva }: Correccion): void {
  const propias = new Set(anterior.lineas.map((linea) => linea.id));
  const citadas = nueva.lineas.flatMap((linea) => (linea.id ? [linea.id] : []));
  if (citadas.some((id) => !propias.has(id)) || new Set(citadas).size !== citadas.length)
    throw new OrdenInvalida('Las líneas no son de esta orden: vuelva a abrirla.');
}

/** Lo ya facturado no cambia de precio: cambiaría el cotejo. */
function exigirElMismoPrecio(antes: Anterior, despues: Nueva): void {
  const mismo =
    Number(antes.precioUnitario ?? -1) === Number(despues.precioUnitario ?? -1) &&
    antes.precioConIva === despues.precioConIva;
  if (!mismo || aDiezmilesimas(despues.cantidad) < aDiezmilesimas(antes.facturada ?? '0'))
    throw new OrdenNoEditable('De algo ya facturado no se cambia el precio ni se pide menos de lo facturado.');
}

/** No baja de lo que ya llegó ni de lo cerrado; dejarla como estaba siempre vale, aunque haya llegado de más. */
function exigirCantidad(antes: Anterior, despues: Nueva): void {
  const nueva = aDiezmilesimas(despues.cantidad);
  const minimo = aDiezmilesimas(antes.recibida) + aDiezmilesimas(antes.cantidadCerrada);
  if (nueva < aDiezmilesimas(antes.cantidad) && nueva < minimo)
    throw new OrdenNoEditable(
      'No puede pedir menos de lo que ya llegó o ya se dio por no esperado. Deje esa cantidad o una mayor.',
    );
}

function exigirLaMismaCosa(antes: Anterior, despues: Nueva | undefined): void {
  if (!despues)
    throw new OrdenNoEditable('No se puede quitar algo que ya tiene recibos anotados: ciérrelo en su lugar.');
  if (QUE_NO_CAMBIA.some((campo) => antes[campo] !== despues[campo]))
    throw new OrdenNoEditable('De algo que ya tiene recibos no se cambia qué es, su unidad ni para qué es.');
}

/**
 * Lo que una corrección no puede cambiar de una orden que ya recibió algo.
 * @throws OrdenInvalida, OrdenNoEditable.
 */
export function exigirCorreccionCompatible(correccion: Correccion): void {
  const { anterior, nueva, recepciones } = correccion;
  exigirIdsPropios(correccion);
  if (
    (recepciones.vigentes || recepciones.conFacturas) &&
    (anterior.proveedorId !== nueva.proveedorId || anterior.moneda !== nueva.moneda)
  )
    throw new OrdenNoEditable('Ya llegó algo de esta orden: no se cambia el proveedor ni la moneda.');
  exigirLasLineas(correccion);
}

function exigirLasLineas({ anterior, nueva, recepciones }: Correccion): void {
  const porId = new Map(nueva.lineas.map((linea) => [linea.id, linea]));
  for (const antes of anterior.lineas) {
    const despues = porId.get(antes.id);
    if (recepciones.lineas.has(antes.id)) exigirLaMismaCosa(antes, despues);
    if (despues) exigirCantidad(antes, despues);
    if (despues && recepciones.facturadas?.has(antes.id)) exigirElMismoPrecio(antes, despues);
  }
}
