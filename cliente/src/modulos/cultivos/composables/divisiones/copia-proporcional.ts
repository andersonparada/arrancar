import type { DatosDeRenglon, RenglonDePresupuesto } from '../../servicios/presupuesto.api';
import type { Division } from '../../servicios/divisiones.api';
import { textoACentesimas } from '../superficie/edicion-de-superficie';

/** La parte del área del origen que pasó al ciclo nuevo, como fracción de enteros (centésimas de m²). */
export interface Proporcion {
  numerador: bigint;
  denominador: bigint;
}

/** La proporción guardada por la división: área trasladada entre área del origen. */
export const proporcionDeLaDivision = (
  division: Pick<Division, 'areaTrasladadaM2' | 'areaDelOrigenM2'>,
): Proporcion => ({
  numerador: BigInt(textoACentesimas(division.areaTrasladadaM2)),
  denominador: BigInt(textoACentesimas(division.areaDelOrigenM2)),
});

/** Un decimal no negativo como entero a esa escala; `null` si no es un número así. */
function aEscala(texto: string, decimales: number): bigint | null {
  if (!new RegExp(`^\\d{1,12}(\\.\\d{1,${decimales}})?$`).test(texto.trim())) return null;
  const [enteros = '0', fraccion = ''] = texto.trim().split('.');
  return BigInt(enteros + fraccion.padEnd(decimales, '0'));
}

function deEscala(valor: bigint, decimales: number): string {
  const digitos = valor.toString().padStart(decimales + 1, '0');
  return `${digitos.slice(0, -decimales)}.${digitos.slice(-decimales)}`;
}

/** Una cifra multiplicada por la proporción y redondeada (mitad hacia arriba); `null` si queda en cero o no es válida. */
export function escalarCifra(texto: string, decimales: number, { numerador, denominador }: Proporcion): string | null {
  const valor = aEscala(texto, decimales);
  if (valor === null || denominador === 0n) return null;
  const escalado = (valor * numerador * 2n + denominador) / (denominador * 2n);
  return escalado === 0n ? null : deEscala(escalado, decimales);
}

/** Si el renglón es de un mes que falta: el de la división o uno posterior (`AAAA-MM` se compara como texto). */
export const faltaDespuesDe = (renglon: RenglonDePresupuesto, fechaDeLaDivision: string): boolean =>
  renglon.mes.slice(0, 7) >= fechaDeLaDivision.slice(0, 7);

/**
 * El renglón del ciclo nuevo: la misma labor, rubro y mes, con la cantidad o el monto en la proporción. Si trae cantidad y
 * costo unitario el monto lo calcula el servidor. `null` si al escalar no queda nada.
 */
export function renglonProporcional(renglon: RenglonDePresupuesto, proporcion: Proporcion): DatosDeRenglon | null {
  const conCantidad = renglon.cantidad !== null && renglon.costoUnitario !== null;
  const cantidad = conCantidad ? escalarCifra(renglon.cantidad ?? '', 4, proporcion) : null;
  const monto = conCantidad ? null : escalarCifra(renglon.monto, 2, proporcion);
  if (conCantidad ? cantidad === null : monto === null) return null;
  return {
    rubroId: renglon.rubroId,
    tipoDeLaborId: renglon.tipoDeLaborId,
    articuloId: renglon.articuloId,
    concepto: renglon.concepto,
    mes: renglon.mes,
    cantidad,
    unidad: renglon.unidad,
    costoUnitario: conCantidad ? renglon.costoUnitario : null,
    monto,
  };
}

/** Los renglones del presupuesto del origen que se copian al ciclo nuevo: los meses que faltan, en proporción al área. */
export function renglonesParaElCicloNuevo(
  renglonesDelOrigen: RenglonDePresupuesto[],
  division: Pick<Division, 'areaTrasladadaM2' | 'areaDelOrigenM2' | 'fecha'>,
): DatosDeRenglon[] {
  const proporcion = proporcionDeLaDivision(division);
  return renglonesDelOrigen
    .filter((renglon) => faltaDespuesDe(renglon, division.fecha))
    .map((renglon) => renglonProporcional(renglon, proporcion))
    .filter((renglon): renglon is DatosDeRenglon => renglon !== null);
}
