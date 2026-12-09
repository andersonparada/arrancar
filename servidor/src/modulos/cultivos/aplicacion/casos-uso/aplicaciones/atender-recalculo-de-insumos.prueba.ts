import { describe, expect, it } from 'vitest';
import {
  PublicadorEventosEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RecalculosEnMemoria, ReferenciasDeAplicacionesEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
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
});
