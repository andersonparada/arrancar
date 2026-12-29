import { describe, expect, it } from 'vitest';
import { capturaDeFila, capturaNueva, faltantesDe, montoDeCadaMes, renglonesDeCaptura } from './captura';
import { filasDe } from './filas';
import { renglonDePrueba } from './renglon.soporte';

const meses = ['2027-01-01', '2027-02-01', '2027-03-01'];
const llena = { ...capturaNueva(meses), rubroId: 'luz', monto: '500' };

describe('captura «cada mes» y «una vez»', () => {
  it('cada mes anota un renglón por cada mes del presupuesto', () => {
    expect(renglonesDeCaptura(llena, meses).map((r) => r.mes)).toEqual(meses);
    expect(renglonesDeCaptura({ ...llena, desde: meses[1]! }, meses)).toHaveLength(2);
  });

  it('una vez anota solo el mes elegido', () => {
    const una = { ...llena, frecuencia: 'una_vez' as const, desde: meses[2]! };

    expect(renglonesDeCaptura(una, meses)).toMatchObject([{ mes: meses[2], monto: '500', descripcion: null }]);
  });

  it('con cantidad y precio no se manda monto', () => {
    const porUnidad = { ...llena, porUnidad: true, cantidad: '2', costoUnitario: '12.50' };

    expect(montoDeCadaMes(porUnidad)).toBe('25.00');
    expect(renglonesDeCaptura(porUnidad, meses)[0]).toMatchObject({ monto: null, cantidad: '2' });
  });

  it('dice qué falta', () => {
    expect(Object.keys(faltantesDe(capturaNueva(meses), meses))).toEqual(['rubroId', 'monto']);
    expect(faltantesDe({ ...llena, desde: meses[2]!, hasta: meses[0]! }, meses)).toHaveProperty('hasta');
    expect(faltantesDe(llena, meses)).toEqual({});
  });

  it('una línea pareja se puede cambiar de una vez; una con meses distintos, no', () => {
    const parejos = meses.map((mes) => renglonDePrueba({ id: mes, mes }));
    const distintos = [...parejos.slice(0, 2), renglonDePrueba({ id: 'x', mes: meses[2]!, monto: '9.00' })];

    expect(capturaDeFila(filasDe(parejos)[0]!, meses)).toMatchObject({ monto: '500.00', reemplaza: meses });
    expect(capturaDeFila(filasDe(distintos)[0]!, meses)).toBeNull();
  });
});
