import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import type { TarjetaEnEdicion } from './tipos-del-dia';

/** En qué siembra y lote se hizo cada labor. Sin Vue; cambia la tarjeta en su sitio. */
type Siembras = readonly api.SiembraParaLabores[];
type Lugar = Pick<TarjetaEnEdicion, 'lugar' | 'faltaElLugar'>;

const todaLaSiembra = (cicloId: string): api.LugarDeTarjeta => ({ cicloId, lugares: [] });

/** Con una sola siembra ya viene elegida (no cuesta ningún toque); con varias hay que decir cuál. */
export function lugarInicial(forma: api.FormaDeLaPantalla, siembras: Siembras): Lugar {
  if (!forma.enSiembra || !siembras.length) return {};
  const [unica, otra] = siembras;
  return otra ? { faltaElLugar: true } : { lugar: todaLaSiembra(unica!.cicloId) };
}

/** Nulo: trabajo general. Volver a tocar la misma siembra conserva el lote. */
export function elegirSiembra(tarjeta: TarjetaEnEdicion, cicloId: string | null): void {
  if (cicloId !== null && tarjeta.lugar?.cicloId === cicloId) return;
  tarjeta.faltaElLugar = false;
  tarjeta.dondeTexto = '';
  if (cicloId === null) delete tarjeta.lugar;
  else tarjeta.lugar = todaLaSiembra(cicloId);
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

/** Las siembras por nombre; si dos se llaman igual, con su código. */
export function opcionesDeSiembra(siembras: Siembras): { cicloId: string; nombre: string }[] {
  const repetido = (nombre: string) => siembras.filter((s) => s.nombre === nombre).length > 1;
  return siembras
    .map((s) => ({ cicloId: s.cicloId, nombre: repetido(s.nombre) ? `${s.nombre} (${s.codigo})` : s.nombre }))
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

/**
 * Lo que dice la tarjeta. De una siembra que ya no está abierta (o con Cultivos apagado) queda el texto con que se
 * guardó.
 */
export function textoDelLugar(tarjeta: TarjetaEnEdicion, siembras: Siembras): string {
  if (tarjeta.faltaElLugar) return 'Falta decir dónde';
  const { lugar, dondeTexto } = tarjeta;
  if (!lugar) return dondeTexto;
  return textoEnLaSiembra(lugar, siembras) ?? (dondeTexto || 'En una siembra');
}

export function lugarAEnviar({ lugar, faltaElLugar }: Lugar): { lugar?: api.LugarDelEnvio } {
  if (faltaElLugar) return { lugar: { cicloId: null } };
  return lugar ? { lugar } : {};
}

export function lugarDelBorrador(lugar: api.LugarDelEnvio | undefined): Lugar {
  if (!lugar) return {};
  if (lugar.cicloId === null) return { faltaElLugar: true };
  return { lugar: { cicloId: lugar.cicloId, lugares: lugar.lugares ?? [] } };
}

const llaveDelLugar = ({ lugar }: TarjetaEnEdicion): string =>
  lugar ? JSON.stringify([lugar.cicloId, lugar.lugares.map((l) => l.id).sort()]) : '';

/** ¿Dos labores son del mismo sitio? La siembra y el lote o, en trabajo general, lo escrito. */
export const mismoLugar = (a: TarjetaEnEdicion, b: TarjetaEnEdicion): boolean =>
  llaveDelLugar(a) === llaveDelLugar(b) && (Boolean(a.lugar) || a.dondeTexto === b.dondeTexto);
