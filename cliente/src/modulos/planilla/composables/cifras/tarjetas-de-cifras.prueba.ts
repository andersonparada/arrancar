import { describe, expect, it } from 'vitest';
import type { FilasDeCifras } from '../../servicios/cifras-de-la-ley.api';
import { DEPARTAMENTOS, opcionesDeClaves } from './catalogo-de-cifras';
import { numeroLimpio, ordenarFilas, tarjetasDe, valorConUnidad, type Formateadores } from './tarjetas-de-cifras';

const formato: Formateadores = { fecha: (v) => `f:${v}`, monto: (v) => `Q${v}` };
const base = { id: 'x', vigenteDesde: '2026-01-01', version: 1, fuente: 'Acuerdo' };

describe('cifras de la ley: tarjetas', () => {
  it('quita los ceros de sobra y deja la unidad', () => {
    expect(numeroLimpio('4.8300')).toBe('4.83');
    expect(numeroLimpio('100.0000')).toBe('100');
    expect(numeroLimpio('12')).toBe('12');
    expect(valorConUnidad('igss_laboral_pct', '4.8300', formato)).toBe('4.83 %');
    expect(valorConUnidad('bonificacion_incentivo_mensual', '250.00', formato)).toBe('Q250.00');
    expect(valorConUnidad('jornada_total_max_horas', '12.0000', formato)).toBe('12 horas');
  });

  it('una cifra se llama como la entiende el operador y marca la corrección', () => {
    const [tarjeta] = tarjetasDe(
      'parametros',
      [{ ...base, id: 'a', clave: 'igss_laboral_pct', valor: '4.8300', version: 2 }],
      formato,
    );
    expect(tarjeta).toMatchObject({ titulo: 'IGSS, cuota laboral', valor: '4.83 %', insignia: 'Corrección' });
    expect(tarjeta?.detalles).toContainEqual({ etiqueta: 'Rige desde', valor: 'f:2026-01-01' });
  });

  it('un escalón dice si cuenta la antigüedad exacta o solo más de ella', () => {
    const filas = [
      { ...base, id: '1', antiguedadMinimaMeses: 2, comparacion: 'mayor', mesesCubiertos: 1, porcentaje: '50.0000' },
      {
        ...base,
        id: '2',
        antiguedadMinimaMeses: 6,
        comparacion: 'mayor_o_igual',
        mesesCubiertos: 2,
        porcentaje: '50.0000',
      },
    ] as FilasDeCifras['suspension'][];
    const [primero, segundo] = tarjetasDe('suspension', filas, formato);
    expect(primero).toMatchObject({ titulo: 'Con más de 2 meses de antigüedad', valor: '1 mes al 50 %' });
    expect(segundo?.titulo).toBe('Desde 6 meses de antigüedad');
  });

  it('lo más nuevo va primero y, en la misma vigencia, por nombre y de la versión mayor a la menor', () => {
    const filas = [
      { ...base, id: 'viejo', clave: 'bono_14_pct', valor: '100', vigenteDesde: '2026-01-01' },
      { ...base, id: 'v1', clave: 'aguinaldo_pct', valor: '100', vigenteDesde: '2027-01-01' },
      { ...base, id: 'v2', clave: 'aguinaldo_pct', valor: '100', vigenteDesde: '2027-01-01', version: 2 },
      { ...base, id: 'bono', clave: 'bono_14_pct', valor: '100', vigenteDesde: '2027-01-01' },
    ] as FilasDeCifras['parametros'][];
    expect(ordenarFilas('parametros', filas).map((f) => f.id)).toEqual(['v2', 'v1', 'bono', 'viejo']);
  });

  it('el catálogo tiene los 22 departamentos y las cifras en el selector van por nombre', () => {
    expect(Object.keys(DEPARTAMENTOS)).toHaveLength(22);
    const textos = opcionesDeClaves().map((o) => o.texto);
    expect(textos).toEqual([...textos].sort((a, b) => a.localeCompare(b, 'es')));
  });
});
