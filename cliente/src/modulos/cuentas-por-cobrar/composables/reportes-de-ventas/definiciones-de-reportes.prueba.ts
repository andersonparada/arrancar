import { describe, expect, it } from 'vitest';
import {
  consultaDeReporte,
  definicionDeReporte,
  erroresDeReporte,
  filtrosInicialesDeReporte,
  reportesVisibles,
} from './definiciones-de-reportes';

const iniciales = filtrosInicialesDeReporte(new Date(2026, 11, 23));
const de = (clave: string) => definicionDeReporte(clave)!;
const con =
  (...permisos: string[]) =>
  (permiso: string) =>
    permisos.includes(permiso.replace('cuentas-por-cobrar.', ''));

const todos = () => true;

describe('definiciones de los reportes', () => {
  it('empieza en el mes en curso y manda solo lo que el reporte usa', () => {
    const filtros = { ...iniciales, cajaId: 'c1', formaId: 'f1' };
    expect(consultaDeReporte(de('cierres-de-caja'), filtros)).toEqual({
      desde: '2026-12-01',
      hasta: '2026-12-23',
      cajaId: 'c1',
    });
    expect(consultaDeReporte(de('continuidad-de-numeracion'), filtros)).toEqual({ anio: '2026' });
    expect(consultaDeReporte(de('efectivo-sin-depositar'), filtros)).toEqual({});
  });

  it('dice cómo corregir el período y el año', () => {
    const alReves = { ...iniciales, desde: '2026-12-31', hasta: '2026-12-01' };
    expect(erroresDeReporte(de('recibos-anulados'), alReves).periodo).toContain('no puede ser posterior');
    expect(erroresDeReporte(de('continuidad-de-numeracion'), { ...iniciales, anio: '26' }).anio).toBeTruthy();
    expect(erroresDeReporte(de('pedidos-sin-entregar'), alReves)).toEqual({});
  });

  it('sin existencias no ofrece las ventas sin descarga', () => {
    const claves = (moduloActivo: () => boolean) =>
      reportesVisibles(con('reportes-de-ventas.ver'), moduloActivo).flatMap(({ reportes }) =>
        reportes.map(({ clave }) => clave),
      );
    expect(claves(todos)).toContain('ventas-sin-descarga');
    expect(claves(() => false)).not.toContain('ventas-sin-descarga');
  });

  it('el índice muestra solo lo que se puede abrir', () => {
    expect(reportesVisibles(con('auditoria.ver'), todos).map(({ titulo }) => titulo)).toEqual(['Auditoría']);
    const ventas = reportesVisibles(con('reportes-de-ventas.ver'), todos);
    expect(ventas.map(({ titulo }) => titulo)).toEqual(['Ventas', 'Caja']);
    expect(ventas[0]!.reportes.map(({ clave }) => clave)).not.toContain('ventas-de-control');
    expect(reportesVisibles(con(), todos)).toEqual([]);
  });
});
