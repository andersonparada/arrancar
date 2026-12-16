import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Conteo } from '../../servicios/conteos.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import { definicionDeReporte } from './definiciones-de-reportes';
import { filtrosIniciales } from './filtros-de-reportes';
import { esColumnaNumerica, formatearCelda } from './formato-de-celda';
import { lineasDeFiltros } from './lineas-de-filtros';
import {
  campoDisponible,
  hayVariasEspecies,
  impedimentoDelReporte,
  opcionesDeConteos,
  opcionesDeEspecies,
  opcionesDeLotes,
  opcionesPorCampo,
} from './opciones-de-reportes';

describe('formato de las celdas', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('da formato a fechas, enteros, decimales, porcentajes y sí o no', () => {
    expect(formatearCelda('2026-12-15', 'fecha')).toMatch(/15/);
    expect(formatearCelda(1234, 'entero')).toMatch(/1.?234/);
    expect(formatearCelda(2.5, 'decimal')).toMatch(/2[.,]5/);
    expect(formatearCelda(7.5, 'porcentaje')).toMatch(/7[.,]5 %/);
    expect(formatearCelda(true, 'siNo')).toBe('Sí');
    expect(formatearCelda(false, 'siNo')).toBe('No');
  });

  it('el cero se ve cero y lo que falta, un guion', () => {
    expect(formatearCelda(0, 'entero')).toBe('0');
    expect(formatearCelda(null, 'decimal')).toBe('—');
    expect(formatearCelda('', 'texto')).toBe('—');
    expect(formatearCelda(null, 'entero', true)).toBe('');
  });

  it('una columna de fecha deja pasar un texto que no es fecha', () => {
    expect(formatearCelda('Sigue en la finca', 'fecha')).toBe('Sigue en la finca');
  });

  it('solo las cifras van a la derecha', () => {
    expect(['texto', 'fecha', 'siNo'].some((t) => esColumnaNumerica(t as 'texto'))).toBe(false);
    expect(['entero', 'decimal', 'porcentaje'].every((t) => esColumnaNumerica(t as 'entero'))).toBe(true);
  });
});

const lote = (cambios: Partial<LoteEnLista>): LoteEnLista =>
  ({ id: 'l', codigo: 'C', nombre: 'N', estado: 'abierto', ...cambios }) as LoteEnLista;

describe('opciones de los filtros', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('las especies van por nombre y el filtro solo se ofrece con más de una', () => {
    const opciones = opcionesDeEspecies(['bovino', 'bubalino']);
    expect(opciones.map((o) => o.texto)).toEqual(['Todas las especies', 'Bovinos', 'Búfalos']);
    expect(hayVariasEspecies(['bovino'])).toBe(false);
    expect(hayVariasEspecies(['bovino', 'bubalino'])).toBe(true);
  });

  it('los lotes van por nombre y señalan los cerrados', () => {
    const textos = opcionesDeLotes([
      lote({ id: '1', nombre: 'Zeta', codigo: 'Z' }),
      lote({ id: '2', nombre: 'Alfa', codigo: 'A', estado: 'cerrado' }),
    ]).map((o) => o.texto);
    expect(textos).toEqual(['Todos los lotes', 'Alfa (A) — cerrado', 'Zeta (Z)']);
  });

  it('solo ofrece los conteos cerrados', () => {
    const conteo = (id: string, estado: Conteo['estado']) =>
      ({ id, estado, localidadNombre: 'La Esperanza', fecha: '2026-06-30' }) as Conteo;
    const opciones = opcionesDeConteos([conteo('1', 'abierto'), conteo('2', 'cerrado'), conteo('3', 'anulado')]);
    expect(opciones.map((o) => o.valor)).toEqual(['2']);
  });

  it('un filtro de selector sin lista, por falta de permiso, no se muestra', () => {
    const todo = {
      fincas: true,
      terceros: true,
      habilitadas: ['bovino', 'bubalino'] as const,
      lotes: true,
      conteos: true,
    };
    expect(campoDisponible('localidadId', todo)).toBe(true);
    expect(campoDisponible('localidadId', { ...todo, fincas: false })).toBe(false);
    expect(campoDisponible('compradorId', { ...todo, terceros: false })).toBe(false);
    expect(campoDisponible('especie', { ...todo, habilitadas: ['bovino'] })).toBe(false);
    expect(campoDisponible('desde', { ...todo, fincas: false })).toBe(true);
  });

  it('arma las opciones de cada selector con su «todas»', () => {
    const opciones = opcionesPorCampo({
      fincas: [{ valor: 'f1', texto: 'La Esperanza' }],
      terceros: [{ valor: 't1', texto: 'Lácteos' }],
      habilitadas: ['bovino'],
      lotes: [],
      conteos: [],
    });
    expect(opciones.localidadId?.map((o) => o.texto)).toEqual(['Todas las fincas', 'La Esperanza']);
    expect(opciones.compradorId?.[0]?.texto).toBe('Todos los compradores');
    expect(opciones.periodo?.map((o) => o.valor)).toEqual(['mes', 'quincena']);
  });
});

describe('lo que impide armar el reporte', () => {
  const conteo = { clave: 'conteo' } as const;
  const listo = { puedeVerConteos: true, cargando: false, hayConteos: true };

  it('solo el reporte del conteo tiene impedimentos', () => {
    expect(impedimentoDelReporte({ clave: 'mortalidad' }, { ...listo, hayConteos: false })).toBeNull();
    expect(impedimentoDelReporte(conteo, listo)).toBeNull();
  });

  it('dice qué hacer sin conteos cerrados o sin permiso, y espera mientras carga', () => {
    expect(impedimentoDelReporte(conteo, { ...listo, hayConteos: false })).toMatch(/Cierre uno/);
    expect(impedimentoDelReporte(conteo, { ...listo, puedeVerConteos: false })).toMatch(/permiso de ver conteos/);
    expect(impedimentoDelReporte(conteo, { ...listo, hayConteos: false, cargando: true })).toBeNull();
  });
});

describe('líneas de filtros del papel', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice el período y cada filtro elegido con su nombre', () => {
    const definicion = definicionDeReporte('movimiento-del-hato')!;
    const consulta = { desde: '2026-01-01', hasta: '2026-12-15', localidadId: 'f1' };
    const lineas = lineasDeFiltros(definicion, consulta, {
      localidadId: [{ valor: 'f1', texto: 'La Esperanza' }],
    });
    expect(lineas[0]).toMatch(/^Del .* al .*/);
    expect(lineas[1]).toBe('Finca: La Esperanza');
    expect(lineas).toHaveLength(2);
  });

  it('un reporte a una fecha dice «Al» y lo no elegido no se menciona', () => {
    const definicion = definicionDeReporte('existencias')!;
    const lineas = lineasDeFiltros(definicion, { fecha: filtrosIniciales().fecha as string }, {});
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatch(/^Al /);
  });

  it('dice cuando solo se piden las guías que faltan', () => {
    const definicion = definicionDeReporte('guias-de-movilizacion')!;
    const lineas = lineasDeFiltros(definicion, { desde: '2026-01-01', hasta: '2026-02-01', sinGuia: 'true' }, {});
    expect(lineas).toContain('Solo las que no traen guía');
  });
});
