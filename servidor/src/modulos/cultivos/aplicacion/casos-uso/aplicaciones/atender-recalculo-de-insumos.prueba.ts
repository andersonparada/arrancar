import { describe, expect, it } from 'vitest';
import {
  PublicadorEventosEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RecalculosEnMemoria, ReferenciasDeAplicacionesEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import type { AjusteAVariacion } from '../../puertos/aplicaciones.js';
import { AtenderRecalculoDeInsumos } from './atender-recalculo-de-insumos.js';

const ARTICULO = '00000000-0000-4000-8000-0000000000a1';

describe('AtenderRecalculoDeInsumos', () => {
  it('anuncia el recálculo con el renglón, el artículo y su tipo de inventario', async () => {
    const movimientoId = crypto.randomUUID();
    const publicador = new PublicadorEventosEnMemoria();
    const atender = new AtenderRecalculoDeInsumos({
      recalculos: new RecalculosEnMemoria([
        {
          ...{ movimientoId, articuloId: ARTICULO, aplicacionId: crypto.randomUUID() },
          ...{ cicloId: crypto.randomUUID(), localidadId: crypto.randomUUID(), cultivoId: crypto.randomUUID() },
          claseDeCiclo: 'anual',
        },
      ]),
      referencias: new ReferenciasDeAplicacionesEnMemoria({ labores: {}, insumos: { [ARTICULO]: { nombre: 'Urea' } } }),
      reloj: { hoy: async () => '2026-06-01' },
      publicadorDeEventos: publicador,
    });
    const evento = {
      id: crypto.randomUUID(),
      nombre: 'inventarios.costo_recalculado',
      datos: { diferencias: [{ movimientoId, diferenciaCentavos: 200 }] },
    };

    await atender.ejecutar(operadorDePrueba(), [evento as never]);

    expect(publicador.nombres()).toEqual(['cultivos.insumos_recalculados']);
    expect(publicador.publicados[0]?.datos).toMatchObject({
      movimientoId,
      articuloId: ARTICULO,
      diferenciaCentavos: 200,
    });
    expect(publicador.publicados[0]?.datos).toHaveProperty('tipoDeInventario');
  });

  describe('con ajustes de división sobre la variación', () => {
    const ajusteBase = () => ({
      ...{ ajusteId: crypto.randomUUID(), divisionId: crypto.randomUUID(), localidadId: crypto.randomUUID() },
      ...{ cicloDeOrigenId: crypto.randomUUID(), cultivoDeOrigenId: crypto.randomUUID(), claseDeOrigen: 'anual' },
      ...{ cicloNuevoId: crypto.randomUUID(), cultivoNuevoId: crypto.randomUUID(), claseNueva: 'perenne' },
      ...{ destinoNuevoId: crypto.randomUUID() as string | null, fecha: '2026-06-01', montoCentavos: 250 },
    });

    async function atenderConAjustes(ajustes: AjusteAVariacion[]) {
      const movimientoId = crypto.randomUUID();
      const publicador = new PublicadorEventosEnMemoria();
      const recalculos = new RecalculosEnMemoria([
        {
          ...{ movimientoId, articuloId: ARTICULO, aplicacionId: crypto.randomUUID() },
          ...{ cicloId: crypto.randomUUID(), localidadId: crypto.randomUUID(), cultivoId: crypto.randomUUID() },
          claseDeCiclo: 'anual',
        },
      ]);
      recalculos.ajustes = ajustes;
      const atender = new AtenderRecalculoDeInsumos({
        recalculos,
        referencias: new ReferenciasDeAplicacionesEnMemoria({
          labores: {},
          insumos: { [ARTICULO]: { nombre: 'Urea' } },
        }),
        reloj: { hoy: async () => '2026-06-01' },
        publicadorDeEventos: publicador,
      });
      const datos = { diferencias: [{ movimientoId, diferenciaCentavos: 1000 }] };
      const evento = { id: crypto.randomUUID(), nombre: 'inventarios.costo_recalculado', datos };
      await atender.ejecutar(operadorDePrueba(), [evento as never]);
      return publicador;
    }

    it('anuncia a variación la parte de un ciclo nuevo de una división ya cerrado, con el ciclo que cede y el que recibe', async () => {
      const ajuste = { ...ajusteBase(), tratamiento: 'a_variacion' as const };

      const publicador = await atenderConAjustes([ajuste]);

      expect(publicador.nombres()).toEqual([
        'cultivos.insumos_recalculados',
        'cultivos.ajuste_de_division_a_variacion',
      ]);
      expect(publicador.publicados[1]?.datos).toMatchObject({
        ...{ cicloId: ajuste.cicloDeOrigenId, cultivoId: ajuste.cultivoDeOrigenId, claseDeCiclo: 'anual' },
        ...{ cicloNuevoId: ajuste.cicloNuevoId, cultivoNuevoId: ajuste.cultivoNuevoId, claseDeCicloNuevo: 'perenne' },
        ...{ destinoNuevoId: ajuste.destinoNuevoId, montoCentavos: 250 },
      });
    });

    it('anuncia desde variación la parte que recibió un ciclo nuevo abierto con el origen cerrado', async () => {
      const ajuste = { ...ajusteBase(), tratamiento: 'desde_variacion' as const, destinoNuevoId: null };

      const publicador = await atenderConAjustes([ajuste]);

      expect(publicador.nombres()).toEqual([
        'cultivos.insumos_recalculados',
        'cultivos.ajuste_de_division_desde_variacion',
      ]);
      expect(publicador.publicados[1]?.datos).toMatchObject({
        ...{ cicloId: ajuste.cicloDeOrigenId, cicloNuevoId: ajuste.cicloNuevoId, destinoNuevoId: null },
        ...{ claseDeCicloNuevo: 'perenne', montoCentavos: 250 },
      });
    });

    it('en una cadena, cada ajuste lleva como ciclo que cede el origen de su división', async () => {
      const primero = { ...ajusteBase(), tratamiento: 'desde_variacion' as const };
      const segundo = { ...ajusteBase(), tratamiento: 'a_variacion' as const, cicloDeOrigenId: primero.cicloNuevoId };

      const publicador = await atenderConAjustes([primero, segundo]);

      expect(publicador.publicados.slice(1).map((e) => (e.datos as { cicloId: string }).cicloId)).toEqual([
        primero.cicloDeOrigenId,
        primero.cicloNuevoId,
      ]);
    });
  });
});
