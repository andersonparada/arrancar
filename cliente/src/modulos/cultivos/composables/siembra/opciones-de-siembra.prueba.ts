import { describe, expect, it } from 'vitest';
import type { Ciclo } from '../../servicios/ciclos.api';
import type { Plantacion } from '../../servicios/plantaciones.api';
import type { ParcelaParaSembrar } from '../../servicios/referencias-de-siembra.api';
import {
  opcionesDeCiclosParaCopiar,
  opcionesDeCiclosPrincipales,
  opcionesDeDestinos,
  opcionesDeFiltroDeEstado,
  opcionesDeLocalidades,
  opcionesDePlantaciones,
  opcionesDeVariedades,
} from './opciones-de-siembra';
import { opcionesDeParcelas, renglonNuevo } from './edicion-de-parcelas';

const textos = (opciones: { texto: string }[]) => opciones.map(({ texto }) => texto);
const ciclo = (id: string, estado: Ciclo['estado'], nombre = id): Ciclo =>
  ({ id, codigo: id, nombre, estado }) as Ciclo;

describe('opciones de los selectores de siembra', () => {
  it('las localidades van por nombre y piden elegir', () => {
    const opciones = opcionesDeLocalidades([
      { id: 'b', nombre: 'Zapote' },
      { id: 'a', nombre: 'Anexo' },
    ]);
    expect(textos(opciones)).toEqual(['Elija una localidad', 'Anexo', 'Zapote']);
  });

  it('las variedades y los destinos inactivos solo se ven si el registro ya los tiene', () => {
    const variedades = [
      { id: 'v1', nombre: 'Vieja', activo: false },
      { id: 'v2', nombre: 'Nueva', activo: true },
    ] as never;
    expect(textos(opcionesDeVariedades(variedades, null))).toEqual(['Sin elegir', 'Nueva']);
    expect(textos(opcionesDeVariedades(variedades, 'v1'))).toEqual(['Sin elegir', 'Nueva', 'Vieja (inactiva)']);
    const destinos = [{ id: 'd1', nombre: 'Venta', activo: false }] as never;
    expect(textos(opcionesDeDestinos(destinos, 'd1'))).toEqual(['Sin elegir', 'Venta (inactivo)']);
  });

  it('las plantaciones retiradas no se ofrecen', () => {
    const plantaciones = [
      { id: 'p1', codigo: 'CAFE-1', cultivoNombre: 'Café', estado: 'en_formacion' },
      { id: 'p2', codigo: 'CAFE-0', cultivoNombre: 'Café', estado: 'retirada' },
    ] as Plantacion[];
    expect(opcionesDePlantaciones(plantaciones).map(({ valor }) => valor)).toEqual([null, 'p1']);
  });

  it('para asociar solo se ofrecen ciclos abiertos y nunca el propio', () => {
    const ciclos = [ciclo('a', 'en_curso'), ciclo('b', 'cerrado'), ciclo('c', 'planificado'), ciclo('d', 'anulado')];
    expect(opcionesDeCiclosPrincipales(ciclos, 'c').map(({ valor }) => valor)).toEqual([null, 'a']);
  });

  it('para copiar el presupuesto sirven todos menos el propio y los anulados', () => {
    const ciclos = [ciclo('a', 'cerrado'), ciclo('b', 'anulado'), ciclo('c', 'en_curso')];
    expect(opcionesDeCiclosParaCopiar(ciclos, 'c').map(({ valor }) => valor)).toEqual([null, 'a']);
  });

  it('el filtro de estado empieza con todos', () => {
    expect(textos(opcionesDeFiltroDeEstado({ a: 'Uno' }))).toEqual(['Todos los estados', 'Uno']);
  });

  it('una parcela ya registrada que hoy no está entre las activas se conserva en su renglón', () => {
    const ajustes = {
      factores: { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 },
      varasPorLadoDeCuerda: 25,
      unidadParaMostrar: 'manzana' as const,
    };
    const parcelas = [{ id: 'p1', codigo: 'P-1', nombre: 'Uno' }] as ParcelaParaSembrar[];
    const renglones = [{ ...renglonNuevo(ajustes), parcelaId: 'vieja' }];
    expect(opcionesDeParcelas(parcelas, renglones, 'vieja').map(({ valor }) => valor)).toEqual([null, 'vieja', 'p1']);
  });
});
