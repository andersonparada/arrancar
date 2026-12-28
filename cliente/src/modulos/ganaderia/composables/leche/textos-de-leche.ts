import type { DestinoDeControl, Ordeno, TurnoDeOrdeno } from '../../servicios/leche.api';
import { conRasgo, NOMBRES_DE_ESPECIE, type Especie } from '../especies';
import { soloBovinos } from '../textos-por-especie';
import { aCentilitros } from './litros';
import { EN_LITROS, mostrarLeche, type UnidadDeLeche } from './unidad-de-leche';

export const NOMBRES_DE_TURNO: Record<TurnoDeOrdeno, string> = {
  manana: 'Mañana',
  tarde: 'Tarde',
  unico: 'Único',
};

export const NOMBRES_DE_DESTINO_DE_CONTROL: Record<DestinoDeControl, string> = {
  venta: 'Venta',
  terneros: 'Terneros',
  descarte: 'Descarte',
};

/** Las especies del catálogo que se ordeñan (`ordena` en el servidor), en el orden del catálogo. */
export const ESPECIES_QUE_SE_ORDENAN: readonly Especie[] = conRasgo(
  Object.keys(NOMBRES_DE_ESPECIE) as Especie[],
  'ordeno',
);

/** Los litros guardados, mostrados en la unidad de la empresa (litros por omisión). */
export const litros = (valor: string | number, unidad: UnidadDeLeche = EN_LITROS): string =>
  mostrarLeche(valor, unidad);

/** Las especies del selector: las habilitadas por la empresa que se ordeñan y, al corregir, la que el ordeño ya tiene. */
export function especiesDeOrdeno(habilitadas: readonly Especie[], actual?: Especie): Especie[] {
  return ESPECIES_QUE_SE_ORDENAN.filter((especie) => habilitadas.includes(especie) || especie === actual);
}

/** La especie con que empieza un ordeño nuevo: la primera habilitada que se ordeña (bovino si ninguna). */
export const especiePorOmisionDeOrdeno = (habilitadas: readonly Especie[]): Especie =>
  especiesDeOrdeno(habilitadas)[0] ?? 'bovino';

export const nombreDeEspecie = (especie: Especie): string => NOMBRES_DE_ESPECIE[especie];

/** Los destinos de un ordeño guardado que no son cero, para leerlos de un vistazo («Entregada 80 L · Terneros 10 L»). */
export function resumenDeDestinos(ordeno: Ordeno, unidad: UnidadDeLeche = EN_LITROS): string {
  const partes: [string, string][] = [
    ['Entregada', ordeno.litrosEntregados],
    [soloBovinos([ordeno.especie]) ? 'Terneros' : 'Crías', ordeno.litrosATerneros],
    ['Consumo de la casa', ordeno.litrosConsumoInterno],
    ['Descartada', ordeno.litrosDescartados],
    ['Merma', ordeno.litrosMerma],
  ];
  return partes
    .filter(([, cantidad]) => (aCentilitros(cantidad) ?? 0) > 0)
    .map(([nombre, cantidad]) => `${nombre} ${litros(cantidad, unidad)}`)
    .join(' · ');
}

/** Los compradores de un ordeño guardado, con lo que se llevó cada uno. */
export const resumenDeEntregas = (ordeno: Ordeno, unidad: UnidadDeLeche = EN_LITROS): string =>
  ordeno.entregas.map((entrega) => `${entrega.comprador} ${litros(entrega.litros, unidad)}`).join(' · ');
