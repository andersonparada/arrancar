import { describe, expect, it } from 'vitest';
import { reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import {
  armarConstancia,
  leyendaDeLaVersion,
  LEYENDA_DE_LA_CONSTANCIA,
  VERSION_ACTUAL_DEL_TEXTO,
} from './constancia-de-liquidacion.js';
import { esProyectoDeImpreso, MARCA_DE_PROYECTO, rotuloDeReimpresion } from './marcas-del-impreso.js';

const DATOS = { computos: [], fechaDeFin: '2026-03-06', ordinaria: null };

describe('versión congelada del texto de la constancia (§26.7 punto 7)', () => {
  it('la versión vigente existe y sin versión se usa la vigente', () => {
    const vigente = armarConstancia(reciboDePrueba(), { ...DATOS, version: VERSION_ACTUAL_DEL_TEXTO });
    const sinVersion = armarConstancia(reciboDePrueba(), DATOS);

    expect(sinVersion).toEqual(vigente);
    expect(leyendaDeLaVersion(VERSION_ACTUAL_DEL_TEXTO)).toBe(LEYENDA_DE_LA_CONSTANCIA);
  });

  it('una versión que no existe se rechaza en vez de imprimir otro texto', () => {
    expect(() => armarConstancia(reciboDePrueba(), { ...DATOS, version: 99 })).toThrow(/versión 99/);
    expect(() => leyendaDeLaVersion(0)).toThrow(/versión 0/);
  });
});

describe('marcas del impreso', () => {
  it('solo es proyecto lo que no está aprobado ni pagado', () => {
    expect(['borrador', 'calculada'].map(esProyectoDeImpreso)).toEqual([true, true]);
    expect(['aprobada', 'pagada'].map(esProyectoDeImpreso)).toEqual([false, false]);
  });

  it('la marca y el rótulo de reimpresión dicen lo que el abogado pidió', () => {
    expect(MARCA_DE_PROYECTO).toBe('PROYECTO – no válido como constancia de pago, no firmar');
    expect(rotuloDeReimpresion('2026-12-10')).toBe('Reimpresión, copia de la constancia emitida el 10-12-2026');
  });
});
