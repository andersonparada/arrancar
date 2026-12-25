import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import type { TarjetaEnEdicion } from './tipos-del-dia';

/** En qué siembra y lote se hizo cada labor. Sin Vue; cambia la tarjeta en su sitio. */
type Siembras = readonly api.SiembraParaLabores[];
type Lugar = Pick<TarjetaEnEdicion, 'lugar' | 'faltaElLugar' | 'general'>;

const todaLaSiembra = (cicloId: string): api.LugarDeTarjeta => ({ cicloId, lugares: [] });

/** Con una sola siembra ya viene elegida (no cuesta ningún toque); con varias hay que decir cuál. */
export function lugarInicial(forma: api.FormaDeLaPantalla, siembras: Siembras): Lugar {
  if (!forma.enSiembra || !siembras.length) return {};
  const [unica, otra] = siembras;
  return otra ? { faltaElLugar: true } : { lugar: todaLaSiembra(unica!.cicloId) };
}

/**
 * Lo que se propone del último día: la misma siembra y lote, o el «Trabajo general» que se escogió. Sin eso, una labor
 * de siembra no se da por general (pudo anotarse antes de poder elegirla), así que se pregunta.
 */
export function lugarPropuesto(
  { lugar, general }: Pick<api.TarjetaDeLaPantalla, 'lugar' | 'general'>,
  forma: api.FormaDeLaPantalla,
  siembras: Siembras,
): Lugar {
  if (lugar) return { lugar };
  if (!forma.enSiembra || !siembras.length) return {};
  return general ? { general: true } : { faltaElLugar: true };
}

/** Nulo: trabajo general, escogido entre las siembras. Volver a tocar la misma siembra conserva el lote. */
export function elegirSiembra(tarjeta: TarjetaEnEdicion, cicloId: string | null): void {
  if (cicloId !== null && tarjeta.lugar?.cicloId === cicloId) return;
  // Lo escrito en «¿Dónde?» sigue valiendo si la labor se queda como general; el texto de una siembra, no.
  if (cicloId !== null || tarjeta.lugar) tarjeta.dondeTexto = '';
  tarjeta.faltaElLugar = false;
  if (cicloId === null) {
    delete tarjeta.lugar;
    tarjeta.general = true;
  } else {
    delete tarjeta.general;
    tarjeta.lugar = todaLaSiembra(cicloId);
  }
}

/** La labor ya no se anota en siembras: se le quita la que tenía, sin que eso cuente como haber escogido. */
export function dejarSinSiembra(tarjeta: TarjetaEnEdicion): void {
  elegirSiembra(tarjeta, null);
  delete tarjeta.general;
}

/** Nulo: toda la siembra. */
export function elegirLote(tarjeta: TarjetaEnEdicion, parcelaId: string | null): void {
  if (!tarjeta.lugar) return;
  const lugares: api.LugarDeLabor[] = parcelaId
    ? [{ tipo: 'parcela', id: parcelaId, areaM2: null, cantidad: null }]
    : [];
  tarjeta.lugar = { cicloId: tarjeta.lugar.cicloId, lugares };
  tarjeta.dondeTexto = '';
}

const conSuCierre = (nombre: string, cerradaEl?: string) =>
  cerradaEl ? `${nombre} (cerrada el ${formatearFecha(cerradaEl)})` : nombre;

/** Las siembras por nombre; si dos se llaman igual, con su código; las ya cerradas lo dicen. */
export function opcionesDeSiembra(siembras: Siembras): { cicloId: string; nombre: string }[] {
  const repetido = (nombre: string) => siembras.filter((s) => s.nombre === nombre).length > 1;
  return siembras
    .map((s) => {
      const nombre = repetido(s.nombre) ? `${s.nombre} (${s.codigo})` : s.nombre;
      return { cicloId: s.cicloId, nombre: conSuCierre(nombre, s.cerradaEl) };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
}

export function lotesDe(lugar: api.LugarDeTarjeta | undefined, siembras: Siembras) {
  const siembra = siembras.find((s) => s.cicloId === lugar?.cicloId);
  return [...(siembra?.parcelas ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
}

/** El nombre de la parte de la siembra, si se sigue ofreciendo. Con varias partes (CC-7) no hay un solo texto. */
function textoEnLaSiembra({ cicloId, lugares }: api.LugarDeTarjeta, siembras: Siembras): string | undefined {
  const siembra = siembras.find((s) => s.cicloId === cicloId);
  if (!lugares.length) return siembra?.texto;
  return lugares.length === 1 ? siembra?.parcelas.find((p) => p.id === lugares[0]!.id)?.texto : undefined;
}

const textoGeneral = (donde: string): string => (donde ? `Trabajo general: ${donde}` : 'Trabajo general');

/**
 * Lo que dice la tarjeta. De una siembra que ya no está abierta (o con Cultivos apagado) queda el texto con que se
 * guardó. Donde se pudo elegir una siembra (`enSiembra` con siembras abiertas), la general también se dice.
 */
export function textoDelLugar(tarjeta: TarjetaEnEdicion, siembras: Siembras, enSiembra = false): string {
  if (tarjeta.faltaElLugar) return 'Falta decir dónde';
  const { lugar, dondeTexto } = tarjeta;
  if (!lugar) return enSiembra && siembras.length ? textoGeneral(dondeTexto) : dondeTexto;
  return textoEnLaSiembra(lugar, siembras) ?? (dondeTexto || 'En una siembra');
}

export function lugarAEnviar({ lugar, faltaElLugar, general }: Lugar): Pick<api.TarjetaDelEnvio, 'lugar' | 'general'> {
  if (faltaElLugar) return { lugar: { cicloId: null } };
  if (lugar) return { lugar };
  return general ? { general: true } : {};
}

export function lugarDelBorrador({ lugar, general }: Pick<api.TarjetaDelEnvio, 'lugar' | 'general'>): Lugar {
  if (!lugar) return general ? { general: true } : {};
  if (lugar.cicloId === null) return { faltaElLugar: true };
  return { lugar: { cicloId: lugar.cicloId, lugares: lugar.lugares ?? [] } };
}

const llaveDelLugar = ({ lugar }: TarjetaEnEdicion): string =>
  lugar ? JSON.stringify([lugar.cicloId, lugar.lugares.map((l) => l.id).sort()]) : '';

/** ¿Dos labores son del mismo sitio? La siembra y el lote o, en trabajo general, lo escrito. */
export const mismoLugar = (a: TarjetaEnEdicion, b: TarjetaEnEdicion): boolean =>
  llaveDelLugar(a) === llaveDelLugar(b) && (Boolean(a.lugar) || a.dondeTexto === b.dondeTexto);
