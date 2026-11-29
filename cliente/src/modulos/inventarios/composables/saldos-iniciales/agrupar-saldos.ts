import type { SaldoInicial } from '../../servicios/saldos-iniciales.api';
import { sumarDecimales } from '../compartido/cantidades';

/** Los renglones de una bodega con lo que suman. */
export interface SaldosDeBodega {
  bodegaId: string;
  bodegaCodigo: string;
  bodegaNombre: string;
  saldos: SaldoInicial[];
  /** `null` si el usuario no ve los costos. */
  valor: string | null;
}

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const porTexto = (a: string, b: string) => a.localeCompare(b, 'es');

/** ¿El renglón tiene lo que se escribió en la búsqueda? Mira artículo, código, lote y bodega. */
export function coincideConLaBusqueda(saldo: SaldoInicial, busqueda: string): boolean {
  const buscado = normalizar(busqueda.trim());
  if (!buscado) return true;
  const textos = [
    saldo.articuloNombre,
    saldo.articuloCodigo,
    saldo.loteCodigo ?? '',
    saldo.bodegaNombre,
    saldo.bodegaCodigo,
  ];
  return textos.some((texto) => normalizar(texto).includes(buscado));
}

/** Dentro de la bodega: por nombre del artículo, luego por lote y por la fecha de la capa (la más antigua primero). */
const porArticulo = (a: SaldoInicial, b: SaldoInicial) =>
  porTexto(a.articuloNombre, b.articuloNombre) ||
  porTexto(a.loteCodigo ?? '', b.loteCodigo ?? '') ||
  a.fechaDeCapa.localeCompare(b.fechaDeCapa);

/** Los renglones que coinciden con la búsqueda, agrupados por bodega (por nombre) con su valor. */
export function agruparPorBodega(saldos: SaldoInicial[], busqueda = ''): SaldosDeBodega[] {
  const grupos = new Map<string, SaldosDeBodega>();
  for (const saldo of saldos.filter((candidato) => coincideConLaBusqueda(candidato, busqueda))) {
    const grupo = grupos.get(saldo.bodegaId) ?? {
      bodegaId: saldo.bodegaId,
      bodegaCodigo: saldo.bodegaCodigo,
      bodegaNombre: saldo.bodegaNombre,
      saldos: [],
      valor: null,
    };
    grupo.saldos.push(saldo);
    grupos.set(saldo.bodegaId, grupo);
  }
  return [...grupos.values()]
    .map((grupo) => ({
      ...grupo,
      saldos: [...grupo.saldos].sort(porArticulo),
      valor: sumarDecimales(
        grupo.saldos.map((saldo) => saldo.costoTotal),
        2,
      ),
    }))
    .sort((a, b) => porTexto(a.bodegaNombre, b.bodegaNombre));
}
