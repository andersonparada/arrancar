import { describe, expect, it } from 'vitest';
import type { PropuestaDeReparto } from '../../servicios/repartos.api';
import {
  datosDeReparto,
  faltaParaRepartir,
  hayCorreccion,
  mesDeHoy,
  montosDeLaPropuesta,
  noAbsorbidoCon,
  primerDiaDelMes,
  repartoNuevo,
} from './edicion-de-reparto';

const propuesta: PropuestaDeReparto = {
  localidadId: 'loc',
  mes: '2026-11-01',
  fecha: '2026-11-30',
  base: 'superficie_util_por_dias',
  deCierre: false,
  saldoDeLaBolsa: '1000.00',
  monto: '1000.00',
  superficieUtilM2: '10000.00',
  montoNoAbsorbido: '250.00',
  lineas: [
    { cicloId: 'a', cicloCodigo: 'MAIZ-1', baseCalculada: '1', monto: '500.00' },
    { cicloId: 'b', cicloCodigo: 'TAB-1', baseCalculada: '1', monto: '250.00' },
  ],
  avisos: [],
};

const lista = () => ({ ...repartoNuevo('loc', 'rub'), montos: montosDeLaPropuesta(propuesta) });

describe('mes del reparto', () => {
  it('el mes de hoy y el primer día del mes', () => {
    expect(mesDeHoy(new Date(2026, 10, 15))).toBe('2026-11');
    expect(primerDiaDelMes('2026-11')).toBe('2026-11-01');
    expect(primerDiaDelMes('')).toBeNull();
    expect(primerDiaDelMes('2026-13')).toBeNull();
  });
});

describe('correcciones a mano', () => {
  it('sin cambios no es manual y lo no absorbido es lo que dice el servidor', () => {
    const montos = montosDeLaPropuesta(propuesta);
    expect(hayCorreccion(propuesta, montos)).toBe(false);
    expect(noAbsorbidoCon(propuesta, montos)).toBe('250.00');
  });

  it('«500» y «500.00» son lo mismo; otro monto sí es corrección', () => {
    expect(hayCorreccion(propuesta, { a: '500', b: '250.0' })).toBe(false);
    expect(hayCorreccion(propuesta, { a: '600', b: '250' })).toBe(true);
    expect(noAbsorbidoCon(propuesta, { a: '600', b: '250' })).toBe('150.00');
  });

  it('un monto mal escrito no se puede calcular', () => {
    expect(noAbsorbidoCon(propuesta, { a: 'abc', b: '250' })).toBeNull();
  });
});

describe('qué falta para repartir', () => {
  it('pide primero la localidad, el mes, el rubro y la propuesta', () => {
    expect(faltaParaRepartir({ ...lista(), localidadId: null }, propuesta)).toMatch(/localidad/);
    expect(faltaParaRepartir({ ...lista(), mes: '' }, propuesta)).toMatch(/mes/);
    expect(faltaParaRepartir({ ...lista(), rubroId: null }, propuesta)).toMatch(/rubro/);
    expect(faltaParaRepartir(lista(), null)).toMatch(/Calculando/);
  });

  it('dice que no hay saldo y que los ciclos no pueden sumar más que la bolsa', () => {
    expect(faltaParaRepartir(lista(), { ...propuesta, monto: '0.00', lineas: [] })).toMatch(/no tiene saldo/);
    expect(faltaParaRepartir({ ...lista(), montos: { a: '900', b: '250' } }, propuesta)).toMatch(/suman más/);
    expect(faltaParaRepartir({ ...lista(), montos: { a: 'x', b: '250' } }, propuesta)).toMatch(/Revise/);
  });

  it('con todo listo no falta nada', () => {
    expect(faltaParaRepartir(lista(), propuesta)).toBeNull();
  });
});

describe('lo que se manda', () => {
  it('sin correcciones el servidor reparte solo', () => {
    expect(datosDeReparto(lista(), propuesta)).toEqual({
      localidadId: 'loc',
      mes: `${mesDeHoy()}-01`,
      rubroId: 'rub',
      monto: null,
      deCierre: false,
      lineas: null,
    });
  });

  it('con correcciones van los montos de cada ciclo y el saldo', () => {
    const datos = datosDeReparto({ ...lista(), montos: { a: ' 400 ', b: '250.00' } }, propuesta);
    expect(datos.monto).toBe('1000.00');
    expect(datos.lineas).toEqual([
      { cicloId: 'a', monto: '400' },
      { cicloId: 'b', monto: '250.00' },
    ]);
  });

  it('un ciclo en cero se deja fuera y lo no asignado queda sin absorber', () => {
    const datos = datosDeReparto({ ...lista(), montos: { a: '0', b: '250.00' } }, propuesta);
    expect(datos.lineas).toEqual([{ cicloId: 'b', monto: '250.00' }]);
  });

  it('con todos los ciclos en cero se manda sin líneas', () => {
    const datos = datosDeReparto({ ...lista(), montos: { a: '0.00', b: '0' } }, propuesta);
    expect(datos.lineas).toEqual([]);
    expect(datos.monto).toBe('1000.00');
  });
});
