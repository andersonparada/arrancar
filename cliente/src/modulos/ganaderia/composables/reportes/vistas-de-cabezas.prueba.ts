import { describe, expect, it } from 'vitest';
import type {
  ExistenciasDelHato,
  FilaDeExistencias,
  MovimientoDelHato,
  Mortalidad,
} from '../../servicios/reportes.api';
import { vistaDeExistencias } from './vista-de-existencias';
import { vistaDeMortalidad } from './vista-de-mortalidad';
import { vistaDeMovimiento } from './vista-de-movimiento';
import { AVISO_DE_ALCANCE } from './vista-de-reporte';

const conteos = { inicial: 10, nacimientos: 0, compras: 0, otrasAltas: 0, reclasificaciones: 0, traslados: 0 };
const mas = { cambiosDePropiedad: 0, ventas: 2, muertes: 0, robosYExtravios: 0, consumo: 0, donaciones: 0 };
const base = { ...conteos, ...mas, devoluciones: 0, final: 8, cuadra: true };

const movimiento = (cambios: Partial<MovimientoDelHato> = {}): MovimientoDelHato => ({
  desde: '2026-01-01',
  hasta: '2026-12-15',
  soloFincasAsignadas: false,
  grupos: [
    {
      propiedad: 'propio',
      filas: [{ ...base, especie: 'bovino', categoria: 'vaca' }],
      total: { ...base },
    },
  ],
  ...cambios,
});

describe('movimiento del hato', () => {
  it('quita las columnas sin movimiento y deja inicial y final', () => {
    const [seccion] = vistaDeMovimiento(movimiento()).secciones;
    const claves = seccion!.columnas.map((c) => c.clave);
    expect(claves).toEqual(['especie', 'categoria', 'inicial', 'ventas', 'final', 'cuadra']);
  });

  it('pone el total al final del grupo y titula con la propiedad', () => {
    const [seccion] = vistaDeMovimiento(movimiento()).secciones;
    expect(seccion!.titulo).toBe('Propio');
    expect(seccion!.filas.at(-1)).toMatchObject({ tono: 'total', celdas: { categoria: 'Total', final: 8 } });
    expect(seccion!.filas[0]!.celdas.categoria).toBe('Vaca');
  });

  it('marca la fila que no cuadra y avisa', () => {
    const datos = movimiento();
    datos.grupos[0]!.filas[0]!.cuadra = false;
    datos.grupos[0]!.total.cuadra = false;
    const vista = vistaDeMovimiento(datos);
    expect(vista.secciones[0]!.filas[0]!.tono).toBe('alerta');
    expect(vista.avisos.join(' ')).toMatch(/no cuadran/);
  });

  it('dice «Solo las fincas asignadas» solo cuando el reporte está recortado', () => {
    expect(vistaDeMovimiento(movimiento()).avisos).not.toContain(AVISO_DE_ALCANCE);
    expect(vistaDeMovimiento(movimiento({ soloFincasAsignadas: true })).avisos).toContain(AVISO_DE_ALCANCE);
  });

  it('sin grupos no hay secciones', () => {
    expect(vistaDeMovimiento(movimiento({ grupos: [] })).secciones).toEqual([]);
  });
});

const fila = (cambios: Partial<FilaDeExistencias> = {}): FilaDeExistencias => ({
  localidadId: 'f1',
  localidadNombre: 'La Esperanza',
  especie: 'bovino',
  categoria: 'vaca',
  proposito: 'leche',
  propiedad: 'propio',
  porcentajePropio: null,
  cabezas: 12,
  ...cambios,
});

const existencias = (): ExistenciasDelHato => ({
  fecha: '2026-12-31',
  propias: [fila(), fila({ localidadId: 'f2', localidadNombre: 'Arrendada', cabezas: 5 })],
  enSociedad: [fila({ propiedad: 'en_sociedad', porcentajePropio: '50.00', cabezas: 4 })],
  enFincaAjena: [fila({ localidadId: 'f2', localidadNombre: 'Arrendada', cabezas: 5 })],
  ajenoEnLaFinca: [],
  totales: { propias: 17, enSociedad: 4, enFincaAjena: 5, ajenoEnLaFinca: 0 },
  aviso: 'El valor se calcula fuera del sistema con el método de valuación de la empresa.',
  soloFincasAsignadas: false,
});

describe('existencias de ganado', () => {
  it('separa lo propio, con su subtotal en finca ajena, de lo que está en sociedad', () => {
    const vista = vistaDeExistencias(existencias());
    expect(vista.secciones.map((s) => s.titulo)).toEqual(['Propias de la empresa', 'En sociedad']);
    const propias = vista.secciones[0]!.filas;
    expect(propias.at(-2)).toMatchObject({ tono: 'total', celdas: { cabezas: 17 } });
    expect(propias.at(-1)).toMatchObject({
      tono: 'subtotal',
      celdas: { finca: 'De ellas, en finca ajena', cabezas: 5 },
    });
  });

  it('señala la finca ajena, muestra el porcentaje y dice el aviso del valor', () => {
    const vista = vistaDeExistencias(existencias());
    expect(vista.secciones[0]!.filas[1]!.celdas.finca).toBe('Arrendada (finca ajena)');
    expect(vista.secciones[1]!.filas[0]!.celdas.porcentaje).toBe('50.00 %');
    expect(vista.avisos[0]).toMatch(/valor se calcula fuera del sistema/);
  });

  it('las cifras de arriba separan lo propio de lo ajeno', () => {
    const cifras = vistaDeExistencias(existencias()).cifras;
    expect(cifras.map((c) => c.etiqueta)).toEqual([
      'Cabezas propias',
      'De ellas, en finca ajena',
      'En sociedad',
      'Ajeno en la finca (no es de la empresa)',
    ]);
  });

  it('sin cabezas propias lo dice en lugar de una tabla vacía', () => {
    const datos = { ...existencias(), propias: [], enFincaAjena: [], enSociedad: [] };
    const [seccion] = vistaDeExistencias(datos).secciones;
    expect(seccion!.filas).toEqual([]);
    expect(seccion!.vacio).toMatch(/no tenía cabezas propias/);
  });
});

describe('mortalidad', () => {
  const datos: Mortalidad = {
    desde: '2026-01-01',
    hasta: '2026-12-15',
    soloFincasAsignadas: false,
    grupos: [
      {
        propiedad: 'propio',
        totalDeMuertes: 3,
        filas: [
          {
            especie: 'bovino',
            categoria: 'ternero',
            causa: 'enfermedad',
            muertes: 3,
            cabezasQueEstuvieron: 40,
            porcentaje: 7.5,
          },
          { especie: 'bovino', categoria: 'toro', causa: null, muertes: 0, cabezasQueEstuvieron: 0, porcentaje: null },
        ],
      },
    ],
  };

  it('muestra la causa, el porcentaje y el total de muertes', () => {
    const [seccion] = vistaDeMortalidad(datos).secciones;
    expect(seccion!.filas[0]!.celdas).toMatchObject({ causa: 'Enfermedad', porcentaje: 7.5 });
    expect(seccion!.filas[1]!.celdas).toMatchObject({ causa: 'Todas las causas', porcentaje: null });
    expect(seccion!.filas.at(-1)).toMatchObject({ tono: 'total', celdas: { muertes: 3 } });
  });
});
