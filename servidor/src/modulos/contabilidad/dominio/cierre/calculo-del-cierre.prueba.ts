import { describe, expect, it } from 'vitest';
import type { CuentaDeEstado } from '../estados/estado.js';
import { calcularCierre, type DatosDelCalculo } from './calculo-del-cierre.js';

const cuenta = (id: string, rubro: CuentaDeEstado['rubro'], tipo: CuentaDeEstado['tipo'] = 'balance') => ({
  id,
  codigo: id,
  nombre: id,
  naturaleza: 'acreedora' as const,
  tipo,
  rubro,
  corriente: false,
  claseDeFlujo: null,
  esDeDetalle: true,
});

const CUENTAS = [
  cuenta('capital', 'capital'),
  cuenta('resultado', 'resultado_del_ejercicio'),
  cuenta('acumulados', 'resultados_acumulados'),
  { ...cuenta('retiros', 'capital'), naturaleza: 'deudora' as const },
  cuenta('ventas', 'ingresos_ordinarios', 'resultados'),
  cuenta('gastos', 'gastos_de_administracion', 'resultados'),
  cuenta('isr', 'impuesto_sobre_la_renta', 'resultados'),
  cuenta('isr_intereses', 'impuesto_sobre_la_renta', 'resultados'),
];

const enlace = (id: string) => CUENTAS.find((c) => c.id === id)!;
const mapa = (saldos: Record<string, number>) => new Map(Object.entries(saldos));
const DEL_ANIO = { ventas: -500_00, gastos: 200_00, isr: 60_00, isr_intereses: 10_00, retiros: 80_00 };

const datos = (cambios: Partial<DatosDelCalculo> = {}, saldos: Partial<DatosDelCalculo['saldos']> = {}) => ({
  ejercicio: 2026,
  fechaDelTraslado: '2027-01-01',
  tipoDePersona: 'individual' as const,
  cuentas: CUENTAS,
  saldos: {
    al31: mapa(DEL_ANIO),
    delAnio: mapa(DEL_ANIO),
    trasladosPosteriores: new Map<string, number>(),
    aperturaDelAnio: new Map<string, number>(),
    ...saldos,
  },
  enlaces: {
    resultadoDelEjercicio: enlace('resultado'),
    resultadosAcumulados: enlace('acumulados'),
    ajustes: enlace('acumulados'),
    capital: enlace('capital'),
    retiros: enlace('retiros'),
  },
  cuentaDeIsrSobreIntereses: 'isr_intereses',
  ...cambios,
});

const lineas = (calculo: ReturnType<typeof calcularCierre>, tipo: string) =>
  calculo.partidas.find((p) => p.tipo === tipo)!.lineas.map((l) => [l.cuentaId, l.debe - l.haber]);

describe('el cálculo del cierre de un año', () => {
  it('separa las cifras del año y no cuenta el ISR sobre intereses como impuesto del año', () => {
    expect(calcularCierre(datos())).toMatchObject({
      resultadoCentavos: 230_00,
      isrCentavos: 60_00,
      ingresosCentavos: 500_00,
      costosYGastosCentavos: 270_00,
      deEjerciciosAnterioresCentavos: 0,
    });
  });

  it('salda los resultados y traslada la ganancia y los retiros al capital del propietario', () => {
    const calculo = calcularCierre(datos());

    expect(lineas(calculo, 'cierre')).toEqual(
      expect.arrayContaining([
        ['ventas', 500_00],
        ['gastos', -200_00],
        ['resultado', -230_00],
      ]),
    );
    expect(calculo.traslado).toMatchObject({ destino: 'capital', retirosTrasladadosCentavos: 80_00 });
    expect(lineas(calculo, 'traslado')).toEqual(
      expect.arrayContaining([
        ['resultado', 230_00],
        ['retiros', -80_00],
        ['capital', -150_00],
      ]),
    );
  });

  it('descuenta lo que un traslado anterior ya movió de los retiros después del 31 de diciembre', () => {
    const calculo = calcularCierre(datos({}, { trasladosPosteriores: mapa({ retiros: -80_00 }) }));

    expect(calculo.traslado.retirosTrasladadosCentavos).toBe(0);
    expect(calculo.retiros?.saldo).toBe(0);
  });

  it('una sociedad traslada a Resultados acumulados', () => {
    const calculo = calcularCierre(datos({ tipoDePersona: 'juridica' }));

    expect(calculo.traslado.destino).toBe('resultados_acumulados');
  });

  it('un año sin movimiento no hace ninguna partida', () => {
    const vacio = new Map<string, number>();

    const calculo = calcularCierre(datos({}, { al31: vacio, delAnio: vacio }));

    expect(calculo.partidas).toEqual([]);
    expect(calculo.resultadoCentavos).toBe(0);
  });
});
