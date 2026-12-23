import { describe, expect, it } from 'vitest';
import { CatalogoDeReglas } from './catalogo-de-reglas.js';
import { traeModuloDeOrigen } from './documento-con-origen.js';
import type { ContextoDeReglas, EventoParaRegla, PlanDeHecho, ReglaDeHecho } from './plan-de-hecho.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

const PLAN: PlanDeHecho = {
  tipo: 'partida',
  partida: { fechaDelHecho: '2026-03-01', glosa: 'Regla', origen: { modulo: 'x.y', documentoId: 'd' }, lineas: [] },
};

const reglaDe = (...nombres: string[]): ReglaDeHecho => ({ nombres, planear: () => PLAN });

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: 'e',
  nombre,
  version: 1,
  datos,
  ocurridoEn: new Date('2026-03-01T12:00:00Z'),
});

describe('el documento con origen lo contabiliza su origen', () => {
  const catalogo = new CatalogoDeReglas([
    reglaDe('inventarios.entrada_registrada', 'inventarios.costo_ajustado'),
    reglaDe('inventarios.costo_recalculado', 'inventarios.salida_por_venta'),
    reglaDe('activos-fijos.activo_capitalizado'),
    reglaDe('libro-de-compras.documento_registrado'),
  ]);

  it.each(['inventarios.entrada_registrada', 'inventarios.costo_ajustado', 'activos-fijos.activo_capitalizado'])(
    '%s con moduloDeOrigen queda sin partida',
    (nombre) => {
      const plan = catalogo.de(nombre)!.planear(evento(nombre, { moduloDeOrigen: 'cultivos' }), contexto);

      expect(plan).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-03-01' });
    },
  );

  it.each(['inventarios.entrada_registrada', 'activos-fijos.activo_capitalizado'])(
    '%s sin origen sigue con su regla',
    (nombre) => {
      expect(catalogo.de(nombre)!.planear(evento(nombre, {}), contexto)).toBe(PLAN);
      expect(catalogo.de(nombre)!.planear(evento(nombre, { moduloDeOrigen: null }), contexto)).toBe(PLAN);
      expect(catalogo.de(nombre)!.planear(evento(nombre, { moduloDeOrigen: '  ' }), contexto)).toBe(PLAN);
    },
  );

  it.each(['inventarios.costo_recalculado', 'inventarios.salida_por_venta'])(
    '%s lo asienta Inventarios aunque lo haya ordenado otro módulo',
    (nombre) => {
      expect(catalogo.de(nombre)!.planear(evento(nombre, { moduloDeOrigen: 'ventas' }), contexto)).toBe(PLAN);
    },
  );

  it('los eventos de otros módulos no cambian aunque traigan moduloDeOrigen', () => {
    const nombre = 'libro-de-compras.documento_registrado';

    expect(catalogo.de(nombre)!.planear(evento(nombre, { moduloDeOrigen: 'cultivos' }), contexto)).toBe(PLAN);
  });

  it('el catálogo sigue listando los mismos nombres y rechazando repetidos', () => {
    expect(catalogo.nombres).toHaveLength(6);
    expect(() => new CatalogoDeReglas([reglaDe('inventarios.a'), reglaDe('inventarios.a')])).toThrow(/Dos reglas/);
  });

  it('traeModuloDeOrigen solo acepta un texto con contenido', () => {
    expect(traeModuloDeOrigen({ moduloDeOrigen: 'cultivos' })).toBe(true);
    expect(traeModuloDeOrigen({ moduloDeOrigen: 7 })).toBe(false);
    expect(traeModuloDeOrigen({})).toBe(false);
  });
});
