import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { formatearMonto } from '@/modulos/core/utilidades/formato';

/** Lo que importa del costo adicional para repartir a mano. */
interface Reparto {
  elegidas: string[];
  partes: Record<string, string>;
  monto: string;
}

/** Un texto de dinero como centavos enteros; `0` si no se puede leer. */
export const aCentavos = (valor: string | number | null | undefined): number => {
  const numero = Math.round(Number(sinMiles(String(valor ?? '').trim())) * 100);
  return Number.isFinite(numero) ? numero : 0;
};

/** Lo que se escribió para cada entrada marcada, en el orden en que se marcaron. */
export const partesDeLasElegidas = (reparto: Pick<Reparto, 'elegidas' | 'partes'>): string[] =>
  reparto.elegidas.map((id) => String(reparto.partes[id] ?? '').trim());

/** Σ de las partes escritas, en centavos. */
export const repartido = (reparto: Pick<Reparto, 'elegidas' | 'partes'>): number =>
  partesDeLasElegidas(reparto).reduce((suma, parte) => suma + aCentavos(parte), 0);

/** Lo que falta (positivo) o sobra (negativo) para que las partes sumen el monto, en centavos. */
export const faltaPorRepartir = (reparto: Reparto): number => aCentavos(reparto.monto) - repartido(reparto);

/** «Falta repartir Q10.00», «Sobran Q2.00» o «Repartido por completo», para quien escribe las partes. */
export function estadoDelReparto(reparto: Reparto): string {
  if ([reparto.monto, ...partesDeLasElegidas(reparto)].some((cifra) => errorDeMonto(cifra) !== null)) {
    return 'Hay cifras por revisar.';
  }
  const falta = faltaPorRepartir(reparto);
  if (falta === 0) return 'Repartido por completo.';
  return falta > 0 ? `Falta repartir ${formatearMonto(falta / 100)}.` : `Sobran ${formatearMonto(-falta / 100)}.`;
}
