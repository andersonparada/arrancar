import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CargaAnimal, ConteoContraElSistema } from '../../servicios/reportes.api';
import { vistaDeCargaAnimal, vistaDelConteo } from './vista-de-conteo-y-carga';

describe('conteo contra el sistema', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const conteo = (): ConteoContraElSistema => ({
    conteo: {
      id: 'c1',
      localidadId: 'f1',
      localidadNombre: 'La Esperanza',
      fecha: '2026-06-30',
      alcance: 'finca',
      responsable: 'Marta',
      jornadaId: null,
      estado: 'cerrado',
      cerradoEn: null,
      observaciones: null,
      anuladoEn: null,
      motivoDeAnulacion: null,
      lineas: [],
      animalesContados: 0,
      totalContadas: 30,
      totalEnSistema: 32,
    },
    cortes: [
      {
        parcelaId: null,
        potrero: null,
        especie: 'bovino',
        categoria: 'vaca',
        propiedad: 'propio',
        cabezasContadas: 10,
        cabezasEnSistema: 10,
        diferencia: 0,
        clase: 'cuadra',
      },
      {
        parcelaId: null,
        potrero: null,
        especie: 'bovino',
        categoria: 'toro',
        propiedad: 'propio',
        cabezasContadas: 1,
        cabezasEnSistema: 3,
        diferencia: -2,
        clase: 'faltante',
      },
    ],
    faltantes: [
      {
        animalId: 'a1',
        arete: '0234',
        diio: null,
        nombre: 'Lola',
        especie: 'bovino',
        categoria: 'toro',
        propiedad: 'propio',
        parcelaId: null,
      },
    ],
  });

  it('pone la diferencia con su signo y marca lo que no cuadra', () => {
    const [cortes] = vistaDelConteo(conteo()).secciones;
    expect(cortes!.filas[0]!.tono).toBeUndefined();
    expect(cortes!.filas[1]).toMatchObject({ tono: 'alerta', celdas: { diferencia: '-2', resultado: 'Faltan' } });
  });

  it('lista los animales que faltaron con su arete y su nombre', () => {
    const vista = vistaDelConteo(conteo());
    expect(vista.secciones[1]!.filas[0]!.celdas.animal).toBe('0234 · Lola');
    expect(vista.cifras.map((c) => c.valor)).toEqual(['30', '32', '-2']);
    expect(vista.encabezado?.[0]).toMatch(/La Esperanza/);
  });

  it('por potrero agrega la columna y el potrero de cada corte y faltante', () => {
    const datos = conteo();
    datos.conteo.alcance = 'potrero';
    datos.cortes[0]!.potrero = 'La Loma';
    datos.cortes[0]!.parcelaId = 'p1';
    datos.cortes[1]!.potrero = 'Sin potrero';
    const [cortes, faltantes] = vistaDelConteo(datos).secciones;
    expect(cortes!.columnas[0]!.titulo).toBe('Potrero');
    expect(cortes!.filas.map((f) => f.celdas.potrero)).toEqual(['La Loma', 'Sin potrero']);
    expect(faltantes!.filas[0]!.celdas.potrero).toBe('Sin potrero');
  });

  it('sin faltantes no muestra esa sección', () => {
    const datos = { ...conteo(), faltantes: [] };
    expect(vistaDelConteo(datos).secciones).toHaveLength(1);
  });
});

describe('carga animal', () => {
  const potrero = (cambios = {}) => ({
    parcelaId: 'p1',
    codigo: 'P1',
    nombre: 'Potrero Alto',
    activo: true,
    localidadId: 'f1',
    localidadNombre: 'La Esperanza',
    superficieUtilM2: '20000',
    tipoDePasto: null,
    fuenteDeAgua: null,
    capacidadUa: '4.00',
    diasDeDescanso: null,
    observaciones: null,
    cabezas: 5,
    unidadesAnimal: 4.5,
    cargaUaPorHa: 2.25,
    especies: ['bovino' as const],
    ...cambios,
  });
  const carga = (potreros = [potrero()]): CargaAnimal => ({
    fecha: '2026-12-15',
    soloFincasAsignadas: false,
    fincas: [
      {
        localidadId: 'f1',
        localidadNombre: 'La Esperanza',
        potreros,
        especies: ['bovino'],
        cabezas: 5,
        unidadesAnimal: 4.5,
        superficieUtilM2: 20000,
        cargaUaPorHa: 2.25,
      },
    ],
  });

  it('muestra hectáreas, carga y capacidad por potrero y el total de la finca', () => {
    const [seccion] = vistaDeCargaAnimal(carga()).secciones;
    expect(seccion!.titulo).toBe('La Esperanza');
    expect(seccion!.filas[0]!.celdas).toMatchObject({
      potrero: 'P1 Potrero Alto',
      hectareas: 2,
      carga: 2.25,
      capacidad: 4,
    });
    expect(seccion!.filas.at(-1)).toMatchObject({ tono: 'total', celdas: { potrero: 'Total de la finca' } });
  });

  it('avisa cuando un potrero no tiene la superficie medida', () => {
    const vista = vistaDeCargaAnimal(carga([potrero({ cargaUaPorHa: null, superficieUtilM2: null })]));
    expect(vista.avisos.join(' ')).toMatch(/sin superficie útil medida/);
    expect(vista.secciones[0]!.filas[0]!.celdas.carga).toBeNull();
  });
});
