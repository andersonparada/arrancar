import { describe, expect, it } from 'vitest';
import {
  OPCIONES_DE_ESTADO,
  filtroDelReporte,
  filtrosDelReportePorOmision,
  textoDeTiempo,
} from './filtros-del-reporte-de-solicitudes';

describe('filtros del reporte de solicitudes', () => {
  it('al abrir pide todo, del primero del mes a hoy', () => {
    expect(filtrosDelReportePorOmision(new Date(2026, 11, 2))).toEqual({
      cuentaBancariaId: null,
      tipo: null,
      estado: null,
      desde: '2026-12-01',
      hasta: '2026-12-02',
    });
  });

  it('manda al servidor solo lo que se eligió', () => {
    const filtro = filtroDelReporte({ ...filtrosDelReportePorOmision(new Date(2026, 11, 2)), estado: 'rechazada' });
    expect(filtro).toEqual({
      cuentaBancariaId: undefined,
      tipo: undefined,
      estado: 'rechazada',
      desde: '2026-12-01',
      hasta: '2026-12-02',
    });
  });

  it('ofrece «Todos» primero y luego cada estado', () => {
    expect(OPCIONES_DE_ESTADO[0]).toEqual({ valor: null, texto: 'Todos' });
    expect(OPCIONES_DE_ESTADO).toHaveLength(5);
  });
});

describe('tiempo para resolver', () => {
  it.each([
    [null, 'Pendiente'],
    [0.2, 'Menos de 1 hora'],
    [5.4, '5 h'],
    [24, '1 d'],
    [52, '2 d 4 h'],
  ])('%s se lee «%s»', (horas, texto) => {
    expect(textoDeTiempo(horas)).toBe(texto);
  });
});
