import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CalculoDelCierre } from '../../../dominio/cierre/calculo-del-cierre.js';
import type { CifraDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { EnlacesLeidos } from './lector-del-ejercicio.js';

const cifra = (clave: string, etiqueta: string, centavos: number): CifraDeCierre => ({
  clave,
  etiqueta,
  valor: deCentavos(centavos),
});

/** Lo que venía sin cerrar de años anteriores y este cierre traslada (caso C de §5.3); nada si no hay. */
function deAniosAnteriores(centavos: number): CifraDeCierre[] {
  if (centavos === 0) return [];
  const etiqueta = `${centavos < 0 ? 'Pérdida' : 'Ganancia'} de años anteriores que se traslada`;
  return [cifra('resultado_de_anios_anteriores', etiqueta, Math.abs(centavos))];
}

/** «Cómo terminó el año» (§9): lo que se guarda con el cierre. */
export function cifrasDelEjercicio(
  calculo: CalculoDelCierre,
  { enlaces }: EnlacesLeidos,
  retencionesPorAcreditar: string | null,
): CifraDeCierre[] {
  const { resultadoCentavos: resultado, isrCentavos } = calculo;
  const cifras = [
    cifra('ingresos', 'Ingresos del año', calculo.ingresosCentavos),
    cifra('costos_y_gastos', 'Costos y gastos del año', calculo.costosYGastosCentavos - isrCentavos),
    cifra('impuesto_sobre_la_renta', 'Impuesto sobre la renta del año', isrCentavos),
    cifra('resultado', resultado < 0 ? 'Pérdida del año' : 'Ganancia del año', Math.abs(resultado)),
  ];
  cifras.push(...deAniosAnteriores(calculo.deEjerciciosAnterioresCentavos));
  if (enlaces.retiros) cifras.push(cifra('retiros', 'Retiros del propietario', calculo.retiros?.saldo ?? 0));
  if (retencionesPorAcreditar !== null) {
    cifras.push({
      clave: 'isr_retenido_por_acreditar',
      etiqueta: 'Retenciones de ISR por acreditar',
      valor: retencionesPorAcreditar,
    });
  }
  return cifras;
}
