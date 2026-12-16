import { pesoParaMostrar, type UnidadDePeso } from '../animales/conversion-de-peso';
import { EN_LITROS, litrosEnUnidad, type UnidadDeLeche } from '../leche/unidad-de-leche';

/**
 * Las unidades con que la empresa quiere ver los reportes en pantalla y en papel (`ganaderia.unidades.*`). Lo guardado
 * sigue en kilos y litros; el Excel también (con la unidad escrita en cada encabezado).
 */
export interface UnidadesDeReporte {
  peso: UnidadDePeso;
  leche: UnidadDeLeche;
}

/** Las unidades guardadas, sin convertir nada. */
export const UNIDADES_GUARDADAS: UnidadesDeReporte = { peso: 'kg', leche: EN_LITROS };

/** Un peso guardado en kilos, en la unidad de la empresa; sin dato, `null`. */
export const pesoDelReporte = (kilos: number | string | null, unidades: UnidadesDeReporte): number | null =>
  kilos === null ? null : pesoParaMostrar(Number(kilos), unidades.peso);

/** Una ganancia diaria guardada en kilos por día, en kg/día o lb/día. */
export const gananciaDelReporte = pesoDelReporte;

/** Litros guardados, en la unidad de leche de la empresa. */
export const lecheDelReporte = (litros: string | number, unidades: UnidadesDeReporte): number =>
  litrosEnUnidad(litros, unidades.leche);

/** El símbolo de la unidad de leche para los encabezados («L» o «botellas»). */
export const simboloDeLeche = (unidades: UnidadesDeReporte): string =>
  unidades.leche.tipo === 'botella' ? 'botellas' : 'L';
