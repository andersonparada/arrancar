import { describe, expect, it } from 'vitest';
import {
  consultaDeReporte,
  definicionDeReporte,
  erroresDeReporte,
  filtrosDeEntrada,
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

  it('lo pendiente de factura se ve a una fecha, por omisión la del fin de mes', () => {
    const pendientes = de('ventas-pendientes-de-factura');
    const hoy = new Date(2027, 1, 3);

    expect(consultaDeReporte(pendientes, filtrosDeEntrada(pendientes, hoy))).toEqual({ hasta: '2027-02-28' });
    expect(filtrosDeEntrada(pendientes, hoy, '2027-01-31').hasta).toBe('2027-01-31');
    expect(filtrosDeEntrada(pendientes, hoy, 'ayer').hasta).toBe('2027-02-28');
    expect(filtrosDeEntrada(pendientes, hoy, '2027-02-31').hasta).toBe('2027-02-28');
    expect(filtrosDeEntrada(de('cierres-de-caja'), hoy, '2027-01-31').hasta).toBe('2027-02-03');
    expect(erroresDeReporte(pendientes, { ...iniciales, hasta: '' }).periodo).toContain('Ver cómo estaba al');
  });

  it('lo pendiente de factura pide además ver las ventas de control', () => {
    const claves = (...permisos: string[]) =>
      reportesVisibles(con(...permisos), todos).flatMap(({ reportes }) => reportes.map(({ clave }) => clave));

    expect(claves('reportes-de-ventas.ver')).not.toContain('ventas-pendientes-de-factura');
    expect(claves('reportes-de-ventas.ver', 'reportes-de-ventas.ver-control')).toContain(
      'ventas-pendientes-de-factura',
    );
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
