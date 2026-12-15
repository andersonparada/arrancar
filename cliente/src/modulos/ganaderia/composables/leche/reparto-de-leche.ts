import type { EdicionDeEntrega, EdicionDeOrdeno } from './edicion-de-ordeno';
import { aCentilitros, centilitrosOCero } from './litros';

/**
 * Adónde fue la leche, en centésimas de la unidad en que se escribe (litros o botellas); `null` en un dato si lo
 * escrito no es un número válido.
 */
export interface ReparticionDeLeche {
  total: number | null;
  entregada: number | null;
  aTerneros: number | null;
  consumo: number | null;
  descartada: number | null;
  /** Lo que falta para que los destinos sumen el total; negativo si los destinos pasan del total. */
  merma: number | null;
}

/** La leche entregada es la suma de las entregas por comprador. */
function sumaDeEntregas(entregas: EdicionDeEntrega[]): number | null {
  let suma = 0;
  for (const entrega of entregas) {
    const cantidad = centilitrosOCero(entrega.litros);
    if (cantidad === null) return null;
    suma += cantidad;
  }
  return suma;
}

/** El reparto de la leche del ordeño; la merma es lo que falta (el operador no la escribe). */
export function repartoDeLeche(edicion: EdicionDeOrdeno): ReparticionDeLeche {
  const total = aCentilitros(edicion.litrosTotales);
  const entregada = sumaDeEntregas(edicion.entregas);
  const aTerneros = centilitrosOCero(edicion.litrosATerneros);
  const consumo = centilitrosOCero(edicion.litrosConsumoInterno);
  const descartada = centilitrosOCero(edicion.litrosDescartados);
  const partes = [entregada, aTerneros, consumo, descartada];
  const merma =
    total === null || partes.includes(null) ? null : total - (partes as number[]).reduce((a, b) => a + b, 0);
  return { total, entregada, aTerneros, consumo, descartada, merma };
}
