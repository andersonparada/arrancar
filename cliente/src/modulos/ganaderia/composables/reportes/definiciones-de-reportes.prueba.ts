import { describe, expect, it } from 'vitest';
import { DEFINICIONES_DE_REPORTES, definicionDeReporte } from './definiciones-de-reportes';
import { consultaDe, erroresDeFiltros, filtrosIniciales, periodosRapidos } from './filtros-de-reportes';

const hoy = new Date(2026, 11, 15);
const reporte = (ruta: string) => definicionDeReporte(ruta)!;

describe('definiciones de reportes de Ganadería', () => {
  it('declara los trece reportes con rutas y claves únicas', () => {
    expect(DEFINICIONES_DE_REPORTES).toHaveLength(13);
    expect(new Set(DEFINICIONES_DE_REPORTES.map((d) => d.ruta)).size).toBe(13);
    expect(new Set(DEFINICIONES_DE_REPORTES.map((d) => d.clave)).size).toBe(13);
  });

  it('encuentra un reporte por su dirección y dice si no existe', () => {
    expect(definicionDeReporte('retiros-vigentes')?.clave).toBe('retiros');
    expect(definicionDeReporte('no-existe')).toBeUndefined();
  });

  it('abre con el año en curso hasta hoy', () => {
    const filtros = filtrosIniciales(hoy);
    expect(filtros.desde).toBe('2026-01-01');
    expect(filtros.hasta).toBe('2026-12-15');
    expect(filtros.fecha).toBe('2026-12-15');
    expect(filtros.periodo).toBe('mes');
  });

  it('manda solo los filtros del reporte y sin los vacíos', () => {
    const filtros = { ...filtrosIniciales(hoy), localidadId: 'f1', especie: null, propietario: '  ' };
    expect(consultaDe(reporte('movimiento-del-hato'), filtros)).toEqual({
      desde: '2026-01-01',
      hasta: '2026-12-15',
      localidadId: 'f1',
    });
    expect(consultaDe(reporte('ganado-ajeno'), { ...filtros, propietario: ' Pérez ' })).toMatchObject({
      propietario: 'Pérez',
    });
    expect(consultaDe(reporte('existencias'), filtros)).toEqual({ fecha: '2026-12-15', localidadId: 'f1' });
  });

  it('manda el período del balance de leche y la marca de solo sin guía', () => {
    const filtros = { ...filtrosIniciales(hoy), sinGuia: 'true' };
    expect(consultaDe(reporte('balance-de-leche'), filtros).periodo).toBe('mes');
    expect(consultaDe(reporte('guias-de-movilizacion'), filtros).sinGuia).toBe('true');
  });

  it('pide la fecha inicial y dice cómo corregir un período al revés', () => {
    const definicion = reporte('mortalidad');
    expect(erroresDeFiltros(definicion, { ...filtrosIniciales(hoy), desde: '' }).desde).toMatch(/fecha inicial/);
    const alReves = erroresDeFiltros(definicion, {
      ...filtrosIniciales(hoy),
      desde: '2026-05-01',
      hasta: '2026-01-01',
    });
    expect(alReves.desde).toBe('La fecha inicial no puede ser posterior a la final.');
  });

  it('rechaza un período de más de un año como el servidor y acepta uno de 365 días', () => {
    const definicion = reporte('movimiento-del-hato');
    const largo = { ...filtrosIniciales(hoy), desde: '2025-12-01', hasta: '2026-12-15' };
    expect(erroresDeFiltros(definicion, largo).desde).toMatch(/hasta un año|pasar de un año/);
    const justo = { ...filtrosIniciales(hoy), desde: '2026-01-01', hasta: '2026-12-31' };
    expect(erroresDeFiltros(definicion, justo)).toEqual({});
  });

  it('el conteo exige elegir uno, y los reportes sin fechas no las exigen', () => {
    expect(erroresDeFiltros(reporte('conteo-contra-el-sistema'), filtrosIniciales(hoy)).conteoId).toMatch(
      /Elija el conteo/,
    );
    expect(erroresDeFiltros(reporte('retiros-vigentes'), { ...filtrosIniciales(hoy), desde: '' })).toEqual({});
    expect(erroresDeFiltros(reporte('retiros-vigentes'), { ...filtrosIniciales(hoy), fecha: '' }).fecha).toBeDefined();
  });

  it('ofrece cuatro períodos de un toque que caben en un año', () => {
    const periodos = periodosRapidos(hoy);
    expect(periodos.map((p) => p.texto)).toEqual(['Este mes', 'Mes anterior', 'Este año', 'Año anterior']);
    expect(periodos[0]).toMatchObject({ desde: '2026-12-01', hasta: '2026-12-15' });
    expect(periodos[1]).toMatchObject({ desde: '2026-11-01', hasta: '2026-11-30' });
    expect(periodos[3]).toMatchObject({ desde: '2025-01-01', hasta: '2025-12-31' });
  });

  it('el mes anterior de enero es diciembre del año pasado', () => {
    const periodos = periodosRapidos(new Date(2027, 0, 10));
    expect(periodos[1]).toMatchObject({ desde: '2026-12-01', hasta: '2026-12-31' });
  });
});
