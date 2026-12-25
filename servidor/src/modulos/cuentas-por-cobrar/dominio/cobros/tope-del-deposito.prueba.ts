import { describe, expect, it } from 'vitest';
import { medirElDeposito, topesDelDeposito, type CifrasDelDeposito } from './tope-del-deposito.js';

/** El caso del representante: el depósito del 15/12 se anota el 10/01. */
const TARDE: CifrasDelDeposito = {
  restoDeSuFechaCentavos: 75000,
  restoDeHoyCentavos: 30000,
  menorSaldoCentavos: 30000,
  restosPosterioresCentavos: [],
};

const medir = (montoSinReciboCentavos: number, motivo?: string, cifras = TARDE) =>
  medirElDeposito(cifras, {
    fecha: '2026-12-15',
    montoSinReciboCentavos,
    totalCentavos: montoSinReciboCentavos + 10000,
    motivo,
    recibos: [],
  });

describe('el tope de un depósito anotado tarde', () => {
  it('hasta el tope de hoy no pide nada', () => {
    const cifras = { ...TARDE, menorSaldoCentavos: 40000 };
    expect(medir(30000, undefined, cifras)).toEqual({
      excesoCentavos: 0,
      sobreElTopeCentavos: 0,
      motivoDeExceso: null,
    });
  });

  it('entre el tope de hoy y el de su fecha pide motivo y no lo suma con el exceso', () => {
    const cifras = { ...TARDE, menorSaldoCentavos: 85000 };
    cifras.restoDeHoyCentavos = 30000;
    expect(() => medir(75000, undefined, cifras)).toThrow(/Q 450\.00 más de lo que hay hoy/);
    expect(medir(75000, 'Se depositó ese día', cifras)).toMatchObject({
      excesoCentavos: 0,
      sobreElTopeCentavos: 45000,
    });
    expect(() => medir(75001, 'Se depositó ese día', cifras)).toThrow(/hasta Q 750\.00/);
  });

  it('un depósito posterior baja el tope de la fecha y lo dice', () => {
    const topes = topesDelDeposito({ ...TARDE, restosPosterioresCentavos: [40000] });
    expect(topes).toMatchObject({ deHoyCentavos: 30000, deSuFechaCentavos: 40000, limitaUnDepositoPosterior: true });
  });

  it('lo que pasa de lo guardado se anota como exceso', () => {
    expect(medir(30000, 'Recibos ya devueltos')).toMatchObject({ excesoCentavos: 10000, sobreElTopeCentavos: 0 });
  });

  it('sin recibos marcados y con resto negativo solo se puede ir de ese resto a cero', () => {
    const cifras = { ...TARDE, restoDeSuFechaCentavos: -30000, menorSaldoCentavos: 100000 };
    expect(topesDelDeposito(cifras)).toMatchObject({ deSuFechaCentavos: 0, minimoCentavos: -30000 });
    expect(() => medir(-30001, undefined, cifras)).toThrow(/no puede ser menor/);
  });
});

describe('depositar menos de lo guardado (recibo entero y lo demás sin recibo negativo)', () => {
  /** Guardado 5,576.86 y un recibo de 5,700.00: el resto es -123.14. */
  const CIFRAS: CifrasDelDeposito = {
    restoDeSuFechaCentavos: -12314,
    restoDeHoyCentavos: -12314,
    menorSaldoCentavos: 557686,
    restosPosterioresCentavos: [],
  };
  const GRANDE = { numeroImpreso: 'RC-000001', montoCentavos: 570000 };
  const CHICO = { numeroImpreso: 'RC-000007', montoCentavos: 100000 };

  const depositarMenos = (totalCentavos: number, recibos: (typeof GRANDE)[], cifras = CIFRAS) => {
    const marcado = recibos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
    return medirElDeposito(cifras, {
      ...{ fecha: '2026-11-30', totalCentavos, recibos },
      montoSinReciboCentavos: totalCentavos - marcado,
    });
  };

  it('4,000.00 con el recibo de 5,700.00 pasa sin exceso ni motivo', () => {
    expect(depositarMenos(400000, [GRANDE])).toEqual({
      ...{ excesoCentavos: 0, sobreElTopeCentavos: 0 },
      motivoDeExceso: null,
    });
  });

  it('si sobra un recibo entero, lo nombra', () => {
    expect(() => depositarMenos(400000, [GRANDE, CHICO])).toThrow(
      'Para depositar Q 4,000.00 no hace falta marcar el recibo RC-000007 de Q 1,000.00. Quítelo.',
    );
  });

  it('el límite es el recibo marcado más pequeño', () => {
    // Lo ya gastado son 123.14: 6,700.00 - 123.14 - 999.99 = 5,576.87.
    const holgado = { ...CIFRAS, menorSaldoCentavos: 1000000 };
    expect(() => depositarMenos(557687, [GRANDE, CHICO], holgado)).not.toThrow();
    expect(() => depositarMenos(557686, [GRANDE, CHICO], holgado)).toThrow(/RC-000007/);
  });

  it('con resto positivo también puede quedar parte del recibo guardada', () => {
    const conResto = { ...CIFRAS, restoDeSuFechaCentavos: 20000, restoDeHoyCentavos: 20000 };
    expect(depositarMenos(400000, [GRANDE], conResto).excesoCentavos).toBe(0);
  });
});
