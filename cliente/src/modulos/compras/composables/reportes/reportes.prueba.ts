import { describe, expect, it } from 'vitest';
import { consultaDe, errorDeFechas, reportesPara, tarjetasDe, textoDeCelda, type Filtros } from './opciones-de-reporte';

const filtros = (cambios: Partial<Filtros> = {}): Filtros => ({
  ...{ reporte: 'ordenes', cuales: 'pendientes', desde: '2027-01-01', hasta: '2027-01-15' },
  ...cambios,
});

describe('los reportes que se ofrecen', () => {
  it('no ofrece el que pide un permiso que falta', () => {
    expect(reportesPara(() => false).map((r) => r.valor)).toEqual(['ordenes', 'sin-factura']);
    expect(reportesPara(() => true)).toHaveLength(4);
  });
});

describe('lo que se le pide al servidor', () => {
  it('manda las fechas solo donde cuentan', () => {
    expect(consultaDe(filtros())).toEqual({ cuales: 'pendientes' });
    expect(consultaDe(filtros({ cuales: 'todas', hasta: '' }))).toEqual({ cuales: 'todas', desde: '2027-01-01' });
    expect(consultaDe(filtros({ reporte: 'sin-factura' }))).toEqual({});
  });

  it('avisa de fechas al revés solo si se usan', () => {
    const alReves = { desde: '2027-02-01', hasta: '2027-01-01' };

    expect(errorDeFechas(filtros(alReves))).toBeNull();
    expect(errorDeFechas(filtros({ ...alReves, reporte: 'sin-orden' }))).toContain('Desde');
  });
});

describe('las celdas y las tarjetas', () => {
  it('escribe los vacíos con raya y no los pinta en la tarjeta', () => {
    expect(textoDeCelda(null, { titulo: 'Moneda', tipo: 'texto' })).toBe('—');

    const [tarjeta] = tarjetasDe({
      titulo: 'x',
      periodo: { desde: null, hasta: '2027-01-15' },
      columnas: [
        { titulo: 'Proveedor', tipo: 'texto' },
        { titulo: 'Orden', tipo: 'texto' },
        { titulo: 'Para cuándo', tipo: 'fecha' },
        { titulo: 'Unidad', tipo: 'texto' },
      ],
      filas: [['Agro', '3', null, 'Quintal']],
      notas: [],
    });

    expect(tarjeta).toEqual({ titulo: 'Agro', detalle: 'Orden 3', datos: [{ titulo: 'Unidad', valor: 'Quintal' }] });
  });
});
