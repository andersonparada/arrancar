import { describe, expect, it } from 'vitest';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';
import { calcularDiferencial } from './calcular-diferencial.js';
import { partida } from './partidas-de-prueba.soporte.js';

const MESES = ['2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01'];

type Azar = (menor: number, mayor: number) => number;

function generador(semilla: number): Azar {
  let estado = semilla;
  return (menor, mayor) => {
    estado = (estado * 1664525 + 1013904223) % 4294967296;
    return menor + (estado % (mayor - menor + 1));
  };
}

const tipoAlAzar = (azar: Azar) => TipoDeCambio.deEscalado(BigInt(azar(740000000, 790000000)));

interface MesDeFondo {
  partida: PartidaEnMonedaExtranjera;
  cierre: TipoDeCambio;
}

/** Movimiento del mes: a veces saca todo (deja el saldo en cero), a veces mete o saca una parte. */
function movimientoDelMes(azar: Azar, saldo: number): number {
  const suerte = azar(0, 9);
  if (suerte < 3 && saldo > 0) return -saldo;
  if (suerte < 5 && saldo > 0) return -Math.floor((saldo * azar(1, 90)) / 100);
  return azar(0, 5000000);
}

function fondoAlAzar(azar: Azar): MesDeFondo[] {
  let saldo = 0;
  let valorOriginal = 0;
  return MESES.map((_, indice) => {
    const movimiento = movimientoDelMes(azar, saldo);
    const equivalente =
      movimiento < 0 ? -tipoAlAzar(azar).aQuetzales(-movimiento) : tipoAlAzar(azar).aQuetzales(movimiento);
    valorOriginal += equivalente;
    const hecha = partida({
      forma: 'fondo',
      naturaleza: 'cuenta_bancaria',
      sentido: 'activo',
      fechaDeOrigen: '2026-11-01',
      valorOriginalEnQuetzalesCentavos: valorOriginal,
      saldoAlInicioCentavos: saldo,
      saldoAlFinalCentavos: saldo + movimiento,
      movimientosEnQuetzalesCentavos: equivalente,
    });
    saldo += movimiento;
    return { partida: hecha, cierre: tipoAlAzar(azar) };
  });
}

function calcularMes(meses: MesDeFondo[], indice: number, metodo: 'acumulativo' | 'reversion') {
  const inicio = indice === 0 ? null : meses[indice - 1]!.cierre;
  const tipos = new Map([['USD', { inicio, cierre: meses[indice]!.cierre }]]);
  const [linea] = calcularDiferencial({ metodo, partidas: [meses[indice]!.partida], tipos, desde: MESES[indice]! });
  return linea!;
}

describe('invariantes de B y C en una cuenta bancaria', () => {
  const azar = generador(13);
  const fondos = Array.from({ length: 300 }, () => fondoAlAzar(azar));

  it('en cada cierre, el efecto acumulado de C es el de B, también con meses en saldo cero', () => {
    for (const fondo of fondos) {
      let acumuladoB = 0;
      let acumuladoC = 0;
      MESES.forEach((_, i) => {
        acumuladoB += calcularMes(fondo, i, 'acumulativo').resultadoCentavos;
        acumuladoC += calcularMes(fondo, i, 'reversion').resultadoCentavos;
        expect(acumuladoC).toBe(acumuladoB);
      });
    }
  });

  it('caso reportado: saldo cero con residuo del costo histórico se reversa en el mes siguiente', () => {
    const fondo = [
      {
        partida: partida({
          forma: 'fondo',
          fechaDeOrigen: '2026-11-01',
          valorOriginalEnQuetzalesCentavos: 1000,
          saldoAlInicioCentavos: 0,
          saldoAlFinalCentavos: 0,
          movimientosEnQuetzalesCentavos: 1000,
        }),
        cierre: TipoDeCambio.crear('7.80'),
      },
      {
        partida: partida({
          forma: 'fondo',
          fechaDeOrigen: '2026-11-01',
          valorOriginalEnQuetzalesCentavos: 40500,
          saldoAlInicioCentavos: 0,
          saldoAlFinalCentavos: 5000,
          movimientosEnQuetzalesCentavos: 39500,
        }),
        cierre: TipoDeCambio.crear('7.90'),
      },
    ];
    expect(calcularMes(fondo, 1, 'reversion').reversionCentavos).toBe(
      -calcularMes(fondo, 0, 'reversion').noRealizadoCentavos,
    );
  });
});
