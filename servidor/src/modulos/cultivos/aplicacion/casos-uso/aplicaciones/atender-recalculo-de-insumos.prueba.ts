import { describe, expect, it } from 'vitest';
import {
  PublicadorEventosEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RecalculosEnMemoria, ReferenciasDeAplicacionesEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import type { AjusteAVariacion, RecalculoPorRegistrar } from '../../puertos/aplicaciones.js';
import { AtenderRecalculoDeInsumos } from './atender-recalculo-de-insumos.js';
import { RegistradorDeRecalculos } from './registrador-de-recalculos.js';

const ARTICULO = '00000000-0000-4000-8000-0000000000a1';

const pendiente = (cambios: Partial<RecalculoPorRegistrar> = {}): RecalculoPorRegistrar => ({
  ...{ movimientoId: crypto.randomUUID(), articuloId: ARTICULO, aplicacionId: crypto.randomUUID() },
  ...{ cicloId: crypto.randomUUID(), localidadId: crypto.randomUUID(), cultivoId: crypto.randomUUID() },
  ...{ claseDeCiclo: 'anual', documentoDeCostoId: null, fecha: '2026-03-10' },
  ...cambios,
});

function armar(recalculos: RecalculosEnMemoria, primerDiaAbierto: string | null = null) {
  const publicador = new PublicadorEventosEnMemoria();
  const atender = new AtenderRecalculoDeInsumos(
    new RegistradorDeRecalculos({
      recalculos,
      referencias: new ReferenciasDeAplicacionesEnMemoria({ labores: {}, insumos: { [ARTICULO]: { nombre: 'Urea' } } }),
      fechas: { primerDiaAbierto: async () => primerDiaAbierto },
      publicadorDeEventos: publicador,
    }),
  );
  return { publicador, atender };
}

const aviso = (nombre: string, datos: object) => ({ id: crypto.randomUUID(), nombre, datos }) as never;

const recalculado = (movimientoId: string, moduloDeOrigen = 'cultivos') =>
  aviso('inventarios.costo_recalculado', { diferencias: [{ movimientoId, moduloDeOrigen }], repartos: [] });

describe('AtenderRecalculoDeInsumos', () => {
  it('anuncia el costo propio contra el inventario, con la fecha de su movimiento', async () => {
    const propio = pendiente();
    const { publicador, atender } = armar(new RecalculosEnMemoria([propio]));

    await atender.ejecutar(operadorDePrueba(), [recalculado(propio.movimientoId)]);

    expect(publicador.nombres()).toEqual(['cultivos.insumos_recalculados']);
    expect(publicador.publicados[0]).toMatchObject({ version: 2 });
    expect(publicador.publicados[0]?.datos).toMatchObject({
      fecha: '2026-03-10',
      renglones: [
        {
          ...{ movimientoId: propio.movimientoId, articuloId: ARTICULO, diferenciaCentavos: 200 },
          ...{ contrapartida: 'inventario', fecha: '2026-03-10', recalculoId: 'recalculo-1', restituyeAId: null },
        },
      ],
    });
    expect(publicador.publicados[0]?.datos).toHaveProperty('renglones.0.tipoDeInventario');
  });

  it('varios a la vez salen en un solo evento, con la fecha del más antiguo', async () => {
    const [primero, segundo] = [pendiente(), pendiente({ fecha: '2026-02-05' })];
    const { publicador, atender } = armar(new RecalculosEnMemoria([primero, segundo]));

    const diferencias = [primero, segundo].map(({ movimientoId }) => ({ movimientoId, moduloDeOrigen: 'cultivos' }));
    await atender.ejecutar(operadorDePrueba(), [aviso('inventarios.costo_recalculado', { diferencias, repartos: [] })]);

    expect(publicador.nombres()).toEqual(['cultivos.insumos_recalculados']);
    expect(publicador.publicados[0]?.datos).toMatchObject({
      fecha: '2026-02-05',
      renglones: [{ aplicacionId: primero.aplicacionId }, { aplicacionId: segundo.aplicacionId }],
    });
  });

  it.each([
    ['un costo adicional o rebaja nuevo', 'inventarios.costo_ajustado', {}],
    ['su anulación', 'inventarios.documento_anulado', { clase: 'rebaja_de_costo' }],
    ['una corrección de peso', 'produccion.correccion_de_peso_aprobada', { documentoDeInventarioId: 'flete' }],
    ['su reversa', 'inventarios.documento_anulado', { clase: 'correccion_de_produccion' }],
  ])('con %s revisa ese documento y lo registra contra la variación', async (_nombre, evento, extra) => {
    const reparto = pendiente({ documentoDeCostoId: 'flete' });
    const { publicador, atender } = armar(new RecalculosEnMemoria([reparto]));

    await atender.ejecutar(operadorDePrueba(), [aviso(evento, { documentoId: 'flete', ...extra })]);

    expect(publicador.publicados[0]?.datos).toMatchObject({
      renglones: [{ contrapartida: 'variacion', documentoDeCostoId: 'flete' }],
    });
  });

  it('con la bonificación de «Me llegó» revisa su rebaja, no la baja; una baja sin rebaja no revisa nada', async () => {
    const recalculos = new RecalculosEnMemoria([pendiente({ documentoDeCostoId: 'rebaja' })]);
    const { publicador, atender } = armar(recalculos);
    const baja = (ajuste: object | null) => aviso('inventarios.baja_por_facturar', { documentoId: 'baja', ajuste });

    await atender.ejecutar(operadorDePrueba(), [baja(null)]);
    expect(recalculos.pedidos).toEqual([]);

    await atender.ejecutar(operadorDePrueba(), [baja({ documentoId: 'rebaja' })]);
    expect(recalculos.pedidos).toMatchObject([{ movimientos: [], documentos: ['rebaja'] }]);
    expect(publicador.publicados[0]?.datos).toMatchObject({ renglones: [{ documentoDeCostoId: 'rebaja' }] });
  });

  it('con el mes cerrado lo registra el primer día abierto', async () => {
    const propio = pendiente();
    const recalculos = new RecalculosEnMemoria([propio]);
    const { publicador, atender } = armar(recalculos, '2026-05-01');

    await atender.ejecutar(operadorDePrueba(), [recalculado(propio.movimientoId)]);

    expect(recalculos.registrados[0]?.fecha).toBe('2026-05-01');
    expect(publicador.publicados[0]?.datos).toMatchObject({
      fecha: '2026-05-01',
      renglones: [{ fecha: '2026-05-01' }],
    });
  });

  it('no revisa lo de otros módulos ni las anulaciones de otras clases', async () => {
    const recalculos = new RecalculosEnMemoria([pendiente()]);
    const { atender } = armar(recalculos);

    await atender.ejecutar(operadorDePrueba(), [
      recalculado('m-1', 'ganaderia'),
      aviso('inventarios.documento_anulado', { documentoId: 'd', clase: 'compra' }),
    ]);

    expect(recalculos.pedidos).toEqual([]);
  });

  describe('con ajustes de división sobre la variación', () => {
    const ajusteBase = () => ({
      ...{ ajusteId: crypto.randomUUID(), divisionId: crypto.randomUUID(), localidadId: crypto.randomUUID() },
      ...{ cicloDeOrigenId: crypto.randomUUID(), cultivoDeOrigenId: crypto.randomUUID(), claseDeOrigen: 'anual' },
      ...{ cicloNuevoId: crypto.randomUUID(), cultivoNuevoId: crypto.randomUUID(), claseNueva: 'perenne' },
      ...{ destinoNuevoId: crypto.randomUUID() as string | null, fecha: '2026-06-01', montoCentavos: 250 },
    });

    async function atenderConAjustes(ajustes: AjusteAVariacion[]) {
      const propio = pendiente();
      const recalculos = new RecalculosEnMemoria([propio]);
      recalculos.ajustes = ajustes;
      const { publicador, atender } = armar(recalculos);
      await atender.ejecutar(operadorDePrueba(), [recalculado(propio.movimientoId)]);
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
