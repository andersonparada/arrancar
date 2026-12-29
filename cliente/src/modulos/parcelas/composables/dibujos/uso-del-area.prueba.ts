import { describe, expect, it } from 'vitest';
import type { Dibujo } from '../../servicios/dibujos.api';
import type { Medicion } from '../../servicios/mediciones.api';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import { insigniaDeDibujo, resumenDeSuperficies, usadoEnMedicion } from './detalles-de-dibujo';
import { edicionDeAreaNueva, planDeArea, type EdicionDeArea } from './uso-del-area';

const AJUSTES: AjustesDeSuperficie = {
  factores: { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 },
  varasPorLadoDeCuerda: 25,
  unidadParaMostrar: 'm2',
};
const dibujo = { id: 'd', metodo: 'esquinas', areaCalculadaM2: '8000.00' } as Dibujo;
const rige = {
  fuente: 'plano_topografico',
  superficieTotalM2: '10000.00',
  superficieUtilM2: '9000.00',
  documento: 'Plano 7',
} as Medicion;
const edicion = (cambios: Partial<EdicionDeArea> = {}): EdicionDeArea => ({
  ...edicionDeAreaNueva(dibujo, '2026-12-28'),
  ...cambios,
});

describe('usar el área de un dibujo', () => {
  it('como total sin medición previa: la útil es el total y la fuente GPS', () => {
    const plan = planDeArea(edicion(), { dibujo, rige: null, ajustes: AJUSTES });

    expect(plan.datos).toMatchObject({
      fuente: 'gps',
      cantidadOriginal: '8000.00',
      unidadOriginal: 'm2',
      cantidadUtil: null,
      dibujoId: 'd',
      vigenteDesde: '2026-12-28',
    });
  });

  it('como total: la útil anterior se conserva si cabe y nunca sube sola', () => {
    const cabe = { ...rige, superficieUtilM2: '5000.00' } as Medicion;
    expect(planDeArea(edicion(), { dibujo, rige: cabe, ajustes: AJUSTES }).utilM2).toBe('5000.00');
  });

  it('como total: si la útil anterior no cabe, se pide', () => {
    const contexto = { dibujo, rige, ajustes: AJUSTES };

    expect(planDeArea(edicion(), contexto)).toMatchObject({ pide: 'util', datos: null });
    expect(planDeArea(edicion({ util: '7000' }), contexto).datos).toMatchObject({ cantidadUtil: '7000.00' });
    expect(planDeArea(edicion({ util: '8500' }), contexto).datos).toBeNull();
  });

  it('solo lo sembrado: el total, la fuente y el documento siguen siendo los del plano', () => {
    const plan = planDeArea(edicion({ que: 'util' }), { dibujo, rige, ajustes: AJUSTES });

    expect(plan.datos).toMatchObject({
      fuente: 'plano_topografico',
      cantidadOriginal: '10000.00',
      cantidadUtil: '8000.00',
      documento: 'Plano 7',
    });
  });

  it('solo lo sembrado sin medición previa: pide el total, que debe alcanzar', () => {
    const contexto = { dibujo, rige: null, ajustes: AJUSTES };

    expect(planDeArea(edicion({ que: 'util' }), contexto).pide).toBe('total');
    expect(planDeArea(edicion({ que: 'util', total: '12000' }), contexto).datos).toMatchObject({ fuente: 'gps' });
    expect(planDeArea(edicion({ que: 'util', total: '7000' }), contexto).datos).toBeNull();
  });

  it('del plano del agrimensor: manda la cifra impresa y avisa si difiere más de 1 %', () => {
    const subido = { ...dibujo, metodo: 'tabla' } as Dibujo;
    const contexto = { dibujo: subido, rige: null, ajustes: AJUSTES };
    const conImpresa = (impresa: string) => planDeArea(edicion({ que: 'plano', impresa }), contexto);

    expect(conImpresa('').pide).toBe('impresa');
    expect(conImpresa('8040').avisos).toEqual([]);
    expect(conImpresa('8200').avisos).toHaveLength(1);
    expect(conImpresa('8200').datos).toMatchObject({ fuente: 'plano_topografico', cantidadOriginal: '8200.00' });
  });
});

describe('cifras de la ficha', () => {
  const mostrar = (m2: string | null) => `${Number(m2)} m²`;
  const caminado = { ...dibujo, id: 'd', enElPlano: true, margenM2: '400.00', estado: 'vigente' } as Dibujo;
  const mediciones = [{ ...rige, estado: 'vigente', dibujoId: null } as Medicion];

  it('junta el título, el agrimensor y lo caminado', () => {
    const texto = resumenDeSuperficies({ tituloM2: '10100.00', mediciones, dibujos: [caminado] }, mostrar, AJUSTES);

    expect(texto).toBe('Título 10100 m² · Agrimensor 10000 m² · Caminada 8000 m², aproximada (entre 7600 y 8400)');
  });

  it('sabe si una medición vigente usa el dibujo', () => {
    expect(usadoEnMedicion(caminado, mediciones)).toBe(false);
    expect(usadoEnMedicion(caminado, [{ ...mediciones[0]!, dibujoId: 'd' }])).toBe(true);
    expect(insigniaDeDibujo(caminado)).toBe('En el plano');
  });
});
