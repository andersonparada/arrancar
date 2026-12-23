import { describe, expect, it } from 'vitest';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';

const ORIGEN: OrigenDePartida = { modulo: 'libro-de-compras.documentos', documentoId: 'd' };
const contexto = (aperturaArmadaEn: Date | null): ContextoDeReglas => ({
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
});
const evento = (ocurridoEn: string): EventoParaRegla => ({
  id: 'e',
  nombre: 'x.y',
  version: 1,
  datos: {},
  ocurridoEn: new Date(ocurridoEn),
});

function buscador(plan: PlanDeHecho, eventos: EventoParaRegla[]): BuscadorDeAltaPendiente {
  return new BuscadorDeAltaPendiente({
    pendientes: { pendientesDeDocumento: async () => eventos },
    catalogo: { nombres: ['x.y'], de: () => ({ nombres: ['x.y'], planear: () => plan }) },
  } as never);
}
const alta = (fechaDelHecho: string): PlanDeHecho => ({
  tipo: 'partida',
  partida: { fechaDelHecho, glosa: 'Factura', origen: ORIGEN, lineas: [] },
});

describe('BuscadorDeAltaPendiente', () => {
  const armada = new Date('2026-01-05T00:00:00Z');

  it('un alta desde el inicio es alta pendiente', async () => {
    const b = buscador(alta('2026-02-01'), [evento('2026-02-01T00:00:00Z')]);
    expect(await b.existe(ORIGEN, contexto(armada))).toBe(true);
  });

  it('un alta anterior al inicio registrada tras armar las aperturas es alta pendiente', async () => {
    const b = buscador(alta('2025-12-31'), [evento('2026-03-01T00:00:00Z')]);
    expect(await b.existe(ORIGEN, contexto(armada))).toBe(true);
  });

  it('un alta anterior al inicio registrada antes de armar las aperturas no lo es', async () => {
    const b = buscador(alta('2025-12-31'), [evento('2026-01-02T00:00:00Z')]);
    expect(await b.existe(ORIGEN, contexto(armada))).toBe(false);
  });

  it('una corrección que crea otro origen es su alta; la que conserva el origen, no', async () => {
    const corregida = (anterior: OrigenDePartida): PlanDeHecho => ({
      tipo: 'correccion',
      cancelacion: {
        fechaDelHecho: '2026-02-01',
        origen: anterior,
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: 'Se corrigió',
      },
      partida: { fechaDelHecho: '2026-02-01', glosa: 'Saldo', origen: ORIGEN, lineas: [] },
    });
    const eventos = [evento('2026-02-01T00:00:00Z')];

    const conOtro = buscador(corregida({ ...ORIGEN, documentoId: 'anterior' }), eventos);
    const conElMismo = buscador(corregida(ORIGEN), eventos);

    expect(await conOtro.existe(ORIGEN, contexto(armada))).toBe(true);
    expect(await conElMismo.existe(ORIGEN, contexto(armada))).toBe(false);
  });

  it('otro documento no es su alta', async () => {
    const otro = { ...ORIGEN, documentoId: 'otro' };
    const b = buscador(alta('2026-02-01'), [evento('2026-02-01T00:00:00Z')]);
    expect(await b.existe(otro, contexto(armada))).toBe(false);
  });
});
