import { describe, expect, it } from 'vitest';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';
import { calcularDiferencial } from './calcular-diferencial.js';
import { partida } from './partidas-de-prueba.soporte.js';

/** Meses con cruce de año; la partida nace el 10 de noviembre. */
const MESES = [
  { desde: '2026-11-01', hasta: '2026-11-30' },
  { desde: '2026-12-01', hasta: '2026-12-31' },
  { desde: '2027-01-01', hasta: '2027-01-31' },
  { desde: '2027-02-01', hasta: '2027-02-28' },
];

type Azar = (menor: number, mayor: number) => number;

/** Generador congruencial: pruebas repetibles sin depender de `Math.random`. */
function generador(semilla: number): Azar {
  let estado = semilla;
  return (menor, mayor) => {
    estado = (estado * 1664525 + 1013904223) % 4294967296;
    return menor + (estado % (mayor - menor + 1));
  };
}

const tipoAlAzar = (azar: Azar) => TipoDeCambio.deEscalado(BigInt(azar(740000000, 790000000)));

interface Escenario {
  /** Por mes: la partida para ese mes y su tipo de cierre. */
  meses: { partida: PartidaEnMonedaExtranjera; cierre: TipoDeCambio }[];
  totalPagadoEnQuetzales: number;
  valorOriginal: number;
}

/** Un mes del escenario: cuánto se paga (nada el primero, todo el último) y a qué tipo. */
function pagoDelMes(azar: Azar, indice: number, saldo: number): { monto: number; enQuetzales: number } {
  const monto = indice === 0 ? 0 : indice === MESES.length - 1 ? saldo : Math.floor((saldo * azar(0, 60)) / 100);
  return { monto, enQuetzales: tipoAlAzar(azar).aQuetzales(monto) };
}

function escenarioAlAzar(azar: Azar, sentido: 'activo' | 'pasivo'): Escenario {
  const montoOriginal = azar(1000, 90000000);
  const valorOriginal = tipoAlAzar(azar).aQuetzales(montoOriginal);
  let saldo = montoOriginal;
  let pagado = 0;
  const meses = MESES.map((mes, indice) => {
    const cierre = tipoAlAzar(azar);
    const pago = pagoDelMes(azar, indice, saldo);
    pagado += pago.enQuetzales;
    const liquidaciones =
      pago.monto === 0
        ? []
        : [
            {
              fecha: `${mes.desde.slice(0, 8)}15`,
              montoCentavos: pago.monto,
              enQuetzalesCentavos: pago.enQuetzales,
              clase: 'pago' as const,
            },
          ];
    const hecha = partida({
      sentido,
      valorOriginalEnQuetzalesCentavos: valorOriginal,
      montoOriginalCentavos: montoOriginal,
      saldoAlInicioCentavos: indice === 0 ? 0 : saldo,
      saldoAlFinalCentavos: saldo - pago.monto,
      liquidaciones,
    });
    saldo -= pago.monto;
    return { partida: hecha, cierre };
  });
  return { meses, totalPagadoEnQuetzales: pagado, valorOriginal };
}

function calcularMes(escenario: Escenario, indice: number, metodo: 'acumulativo' | 'reversion') {
  const { partida: hecha, cierre } = escenario.meses[indice]!;
  const inicio = indice === 0 ? null : escenario.meses[indice - 1]!.cierre;
  const tipos = new Map([['USD', { inicio, cierre }]]);
  const [linea] = calcularDiferencial({ metodo, partidas: [hecha], tipos, desde: MESES[indice]!.desde });
  return linea!;
}

describe.each(['pasivo', 'activo'] as const)('invariantes de B y C en una partida de sentido %s', (sentido) => {
  const azar = generador(sentido === 'pasivo' ? 7 : 11);
  const escenarios = Array.from({ length: 300 }, () => escenarioAlAzar(azar, sentido));
  const signo = sentido === 'pasivo' ? 1 : -1;

  it('saldada la partida, la suma de todos los efectos es la misma con B y con C: valor original menos lo pagado', () => {
    for (const escenario of escenarios) {
      const esperado = signo * (escenario.valorOriginal - escenario.totalPagadoEnQuetzales);
      const b = MESES.map((_, i) => calcularMes(escenario, i, 'acumulativo'));
      const c = MESES.map((_, i) => calcularMes(escenario, i, 'reversion'));

      const totalB = b.reduce((suma, l) => suma + l.realizadoCentavos + l.noRealizadoCentavos, 0);
      const realizadoC = c.reduce((suma, l) => suma + l.realizadoCentavos, 0);

      expect(totalB).toBe(esperado);
      expect(realizadoC).toBe(esperado);
    }
  });

  it('en cada cierre, lo acumulado por B es lo realizado por C hasta ahí más su no realizado del mes', () => {
    for (const escenario of escenarios) {
      let acumuladoB = 0;
      let realizadoC = 0;
      MESES.forEach((_, i) => {
        const b = calcularMes(escenario, i, 'acumulativo');
        const c = calcularMes(escenario, i, 'reversion');
        acumuladoB += b.realizadoCentavos + b.noRealizadoCentavos;
        realizadoC += c.realizadoCentavos;

        expect(acumuladoB).toBe(realizadoC + c.noRealizadoCentavos);
      });
    }
  });

  it('al saldarse la partida ya no queda no realizado en ningún método', () => {
    for (const escenario of escenarios) {
      for (const metodo of ['acumulativo', 'reversion'] as const) {
        expect(calcularMes(escenario, MESES.length - 1, metodo).noRealizadoCentavos).toBe(0);
      }
    }
  });
});

describe('resultado del mes con reversión', () => {
  it('la suma mensual del efecto de C es lo realizado, sin doble conteo del no realizado', () => {
    const azar = generador(5);
    for (let n = 0; n < 200; n++) {
      const escenario = escenarioAlAzar(azar, 'pasivo');
      const lineas = MESES.map((_, i) => calcularMes(escenario, i, 'reversion'));
      const suma = lineas.reduce((total, l) => total + l.resultadoCentavos, 0);
      const realizado = lineas.reduce((total, l) => total + l.realizadoCentavos, 0);

      expect(suma).toBe(realizado);
    }
  });

  it('con B no hay reversión', () => {
    const escenario = escenarioAlAzar(generador(9), 'activo');
    expect(MESES.every((_, i) => calcularMes(escenario, i, 'acumulativo').reversionCentavos === 0)).toBe(true);
  });
});
