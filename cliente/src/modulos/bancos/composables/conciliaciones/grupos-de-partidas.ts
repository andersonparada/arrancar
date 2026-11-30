import type { PartidasDeConciliacion } from '../../servicios/conciliaciones.api';
import { TITULO_DE_COBRADOS_ANTES, TITULO_DE_CUOTAS_POR_FACTURAR } from './textos-de-carga-inicial';

export interface GrupoDePartidas {
  clave: keyof PartidasDeConciliacion;
  titulo: string;
  signo: '+' | '−';
}

const OPCIONALES: (keyof PartidasDeConciliacion)[] = ['cobradosAntesDeSuFecha', 'cuotasPorFacturar'];

const GRUPOS_DE_CUENTA: GrupoDePartidas[] = [
  { clave: 'chequesEnCirculacion', titulo: 'Cheques en circulación', signo: '+' },
  { clave: 'otrosDebitosEnTransito', titulo: 'Otros débitos en tránsito', signo: '+' },
  { clave: 'creditosEnTransito', titulo: 'Créditos y depósitos en tránsito', signo: '−' },
  { clave: 'cobradosAntesDeSuFecha', titulo: TITULO_DE_COBRADOS_ANTES, signo: '−' },
  { clave: 'cuotasPorFacturar', titulo: TITULO_DE_CUOTAS_POR_FACTURAR, signo: '+' },
];

/**
 * En una tarjeta el saldo de arriba es el «saldo por pagar» del emisor (signo opuesto al de libros), así que los
 * signos van al revés y no hay cheques.
 */
const GRUPOS_DE_TARJETA: GrupoDePartidas[] = [
  { clave: 'otrosDebitosEnTransito', titulo: 'Consumos que el emisor aún no cobró', signo: '−' },
  { clave: 'creditosEnTransito', titulo: 'Pagos en tránsito', signo: '+' },
  { clave: 'cuotasPorFacturar', titulo: TITULO_DE_CUOTAS_POR_FACTURAR, signo: '−' },
];

/** Los grupos de partidas que se muestran; los opcionales solo si tienen partidas. */
export function gruposDePartidas(partidas: PartidasDeConciliacion, tarjeta: boolean): GrupoDePartidas[] {
  const grupos = tarjeta ? GRUPOS_DE_TARJETA : GRUPOS_DE_CUENTA;
  return grupos.filter((g) => !OPCIONALES.includes(g.clave) || (partidas[g.clave] ?? []).length > 0);
}
