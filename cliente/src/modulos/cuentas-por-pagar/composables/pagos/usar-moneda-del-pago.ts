import { computed, type Ref } from 'vue';
import type { MediosDePago, NotaParaLigar, ParaPagar } from '../../servicios/tipos-de-pagos';
import { cargosIncluidos, lineasDelPago, totalDelPago, type EdicionDePago } from './edicion-de-pago';
import {
  casoDeMoneda,
  type CruceDelPago,
  cuentaDelMedio,
  equivalenteDelPago,
  monedaDeLosCargos,
  monedaExtranjeraDelPago,
  pideTipoAcordado,
} from './moneda-del-pago';

function equivalenteDe(
  edicion: EdicionDePago,
  datos: ParaPagar | null,
  { caso, monedaDeLaCuenta }: Pick<CruceDelPago, 'caso' | 'monedaDeLaCuenta'>,
): string | null {
  if (!datos) return null;
  const total = totalDelPago(lineasDelPago(edicion, datos));
  return equivalenteDelPago(total, { caso, tipo: edicion.tipoDeCambio, monedaDeLaCuenta });
}

/**
 * Lo que la pantalla de pago sabe de las monedas: la de los cargos elegidos, la de la cuenta con la que se paga, cómo se
 * cruzan y cuál es la extranjera (para pedir su tipo). Solo ordena la pantalla; el servidor valida cada caso.
 */
export function usarMonedaDelPago(
  edicion: EdicionDePago,
  datos: Ref<ParaPagar | null>,
  medios: Ref<MediosDePago | null>,
) {
  const monedaDeLosCargosElegidos = computed(() =>
    datos.value ? monedaDeLosCargos(cargosIncluidos(edicion, datos.value)) : null,
  );
  const cuenta = computed(() => cuentaDelMedio(medios.value?.cuentas ?? [], edicion.forma, edicion.medio));
  const monedaDeLaCuenta = computed(() => cuenta.value?.moneda ?? null);
  const caso = computed(() => casoDeMoneda(monedaDeLosCargosElegidos.value, monedaDeLaCuenta.value));
  return {
    monedaDeLosCargos: monedaDeLosCargosElegidos,
    monedaDeLaCuenta,
    casoDeMoneda: caso,
    equivalente: computed(() =>
      equivalenteDe(edicion, datos.value, { caso: caso.value, monedaDeLaCuenta: monedaDeLaCuenta.value }),
    ),
    tipoAcordado: computed(() => (pideTipoAcordado(caso.value) ? edicion.tipoDeCambio : '')),
    pideTipoAcordado: computed(() => pideTipoAcordado(caso.value)),
    monedaExtranjera: computed(() => monedaExtranjeraDelPago(monedaDeLosCargosElegidos.value, monedaDeLaCuenta.value)),
  };
}

/** Las notas que sirven al pago: solo las de la moneda de los cargos (una nota liga cargos de su propia moneda). */
export function notasDeLaMoneda(notas: readonly NotaParaLigar[], moneda: string | null): NotaParaLigar[] {
  return moneda ? notas.filter((nota) => nota.moneda === moneda) : [...notas];
}
