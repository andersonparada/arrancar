import type { EstadoDePartida, FiltrosDePartidas, TipoDePartida } from '../servicios/partidas.api';

/** Los filtros como se escriben en la pantalla: lo vacío significa «sin filtrar». */
export interface FiltrosEnPantalla {
  desde: string;
  hasta: string;
  tipo: TipoDePartida | '';
  estado: EstadoDePartida | '';
  texto: string;
}

export const LIMITE_DE_PARTIDAS = 50;

export const filtrosVacios = (): FiltrosEnPantalla => ({ desde: '', hasta: '', tipo: '', estado: '', texto: '' });

/** Lo que se pide al servidor: solo los filtros con valor, de la página pedida. */
export function consultaDePartidas(filtros: FiltrosEnPantalla, pagina: number): FiltrosDePartidas {
  return {
    desde: filtros.desde || undefined,
    hasta: filtros.hasta || undefined,
    tipo: filtros.tipo || undefined,
    estado: filtros.estado || undefined,
    texto: filtros.texto.trim() || undefined,
    pagina,
    limite: LIMITE_DE_PARTIDAS,
  };
}

/** Cuántos filtros están puestos (para ofrecer «Quitar filtros»). */
export const filtrosPuestos = (filtros: FiltrosEnPantalla): number =>
  Object.values(filtros).filter((valor) => valor.trim() !== '').length;

/** Si la fecha de inicio es posterior a la final, el servidor no encontraría nada: se avisa antes. */
export const rangoInvertido = ({ desde, hasta }: FiltrosEnPantalla): boolean => !!desde && !!hasta && desde > hasta;

/** Cuántas partidas faltan por traer. */
export const faltanPorTraer = (traidas: number, total: number): number => Math.max(0, total - traidas);
