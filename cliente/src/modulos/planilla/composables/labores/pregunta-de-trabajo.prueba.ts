import { describe, expect, it } from 'vitest';
import type { EnlacesDeLabores, Labor } from '../../servicios/labores.tipos';
import { insigniaDeLaLabor } from './detalles-de-labor';
import { enumerar } from './enumerar';
import { datosDeLabor, edicionDeLabor, edicionDeLaborNueva } from './edicion-de-labor';
import {
  destinosFueraDelCampo,
  notaDeLaEnlazada,
  preguntaDeLaLabor,
  problemasDeLaPregunta,
  respuestasDeTrabajo,
  SIN_PREGUNTA,
} from './pregunta-de-trabajo';

const ENLACES: EnlacesDeLabores = {
  preguntar: true,
  libres: [
    { tipoDeLaborId: 'acarreo', nombre: 'Acarreo' },
    { tipoDeLaborId: 'corte', nombre: 'Corte de hoja' },
  ],
  enlazadas: [{ tipoDeLaborId: 'chapeo', nombre: 'Chapeo', laborId: 'l1' }],
};

const nueva = { ...edicionDeLaborNueva(), nombre: 'Corte tabaco de hoja' };
const pregunta = preguntaDeLaLabor(ENLACES, nueva);

describe('¿En qué se trabaja?', () => {
  it('ofrece las labores libres, las parecidas primero', () => {
    expect(pregunta.libres.map(({ texto }) => texto)).toEqual(['Corte de hoja', 'Acarreo']);
    expect(pregunta.enlazadaCon).toBeNull();
    expect(preguntaDeLaLabor(ENLACES, { id: 'l1', nombre: 'Chapeo' }).enlazadaCon).toBe('Chapeo');
    expect(preguntaDeLaLabor({ ...ENLACES, preguntar: false }, nueva)).toEqual(SIN_PREGUNTA);
  });

  it('es obligatoria y no trae nada marcado', () => {
    expect(problemasDeLaPregunta(nueva, pregunta)).toHaveProperty('enQue');
    expect(problemasDeLaPregunta({ ...nueva, enQue: 'siembra' }, pregunta)).toHaveProperty('tipoDeLaborId');
    expect(problemasDeLaPregunta({ ...nueva, enQue: 'no_es_del_campo' }, pregunta)).toHaveProperty('destinoDelCosto');
    expect(problemasDeLaPregunta({ ...nueva, enQue: 'finca' }, pregunta)).toEqual({});
    expect(problemasDeLaPregunta(nueva, SIN_PREGUNTA)).toEqual({});
  });

  it('en una siembra enlaza y se reparte; para toda la finca solo se reparte', () => {
    const siembra = datosDeLabor({ ...nueva, enQue: 'siembra', tipoDeLaborId: 'corte' }, pregunta);
    const finca = datosDeLabor({ ...nueva, enQue: 'finca', tipoDeLaborId: 'corte' }, pregunta);

    expect(siembra).toMatchObject({ destinoDelCosto: 'comun_del_campo', tipoDeLaborId: 'corte' });
    expect(finca.destinoDelCosto).toBe('comun_del_campo');
    expect(finca).not.toHaveProperty('tipoDeLaborId');
  });

  it('una labor guardada recuerda su respuesta y sin pregunta conserva el destino', () => {
    const guardada = { ...nueva, id: 'l2', activo: true, formas: [], destinoDelCosto: 'ventas' } as Labor;

    expect(edicionDeLabor(guardada).enQue).toBe('no_es_del_campo');
    expect(datosDeLabor(edicionDeLabor(guardada)).destinoDelCosto).toBe('ventas');
  });

  it('marca en la lista la que no ha respondido', () => {
    const labor = { id: 'l2', activo: true, destinoDelCosto: null, peligrosa: true } as Labor;

    expect(insigniaDeLaLabor(labor, ENLACES)).toBe('Falta decir en qué se trabaja');
    expect(insigniaDeLaLabor({ ...labor, id: 'l1' }, ENLACES)).toBe('Peligrosa');
    expect(insigniaDeLaLabor(labor, null)).toBe('Peligrosa');
  });

  it('con Ganadería ofrece «Con los animales», que guarda Producción sin enlazar, y lo reconoce al editar', () => {
    const conGanado = preguntaDeLaLabor(ENLACES, nueva, true);
    const animales = datosDeLabor({ ...nueva, enQue: 'animales', tipoDeLaborId: 'corte' }, conGanado);
    const guardada = { ...nueva, id: 'l2', activo: true, formas: [], destinoDelCosto: 'produccion' } as Labor;

    expect(respuestasDeTrabajo(true).map(({ valor }) => valor)).toContain('animales');
    expect(animales.destinoDelCosto).toBe('produccion');
    expect(animales).not.toHaveProperty('tipoDeLaborId');
    expect(problemasDeLaPregunta({ ...nueva, enQue: 'animales' }, conGanado)).toEqual({});
    expect(edicionDeLabor(guardada, true).enQue).toBe('animales');
    expect(edicionDeLabor(guardada, false).enQue).toBe('no_es_del_campo');
    const cambiada = { ...edicionDeLabor(guardada, true), enQue: 'no_es_del_campo' as const };
    expect(problemasDeLaPregunta(cambiada, conGanado)).toHaveProperty('destinoDelCosto');
  });

  it('«Para toda la finca» avisa que no es para los animales', () => {
    const finca = (conGanado: boolean) => respuestasDeTrabajo(conGanado).find(({ valor }) => valor === 'finca')!.ayuda;

    expect(finca(true)).toContain('elija «Con los animales»');
    expect(finca(false)).not.toContain('animales');
  });

  it('no nombra el ganado sin Ganadería y enumera las fechas', () => {
    expect(respuestasDeTrabajo(false).map(({ valor }) => valor)).toEqual(['siembra', 'finca', 'no_es_del_campo']);
    expect(destinosFueraDelCampo(false)[0]!.texto).toBe('Otra producción');
    expect(destinosFueraDelCampo(true).map(({ valor }) => valor)).toEqual(['administracion', 'ventas']);
    expect(enumerar(['a', 'b', 'c'])).toBe('a, b y c');
  });
});

describe('una labor enlazada con Cultivos', () => {
  it('con Ganadería aclara que para potreros se cree una propia; sin ella no la nombra', () => {
    expect(notaDeLaEnlazada({ ...SIN_PREGUNTA, conGanado: true })).toContain('«Chapeo de potreros»');
    expect(notaDeLaEnlazada(SIN_PREGUNTA)).toBe('');
  });
});
