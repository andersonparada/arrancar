import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { armarDependenciasDeReportes } from '../../../pruebas/dobles-de-reportes.js';
import type { SaldosPorApartar } from '../../puertos/puertos-de-reportes.js';
import { VerHechosSinPartida } from './ver-hechos-sin-partida.js';

const inicioDe = (armada: boolean, modulos: string[] = []) =>
  ({
    fecha: '2026-01-01',
    tieneLaAperturaArmada: armada,
    modulosDeLaApertura: new Set(modulos),
  }) as unknown as InicioContable;

async function ver(inicio: InicioContable | null, codigo?: string) {
  const { dependencias } = armarDependenciasDeReportes();
  const apartados: (SaldosPorApartar | null)[] = [];
  const informe = await new VerHechosSinPartida({
    ...dependencias,
    inicios: { obtener: async () => inicio } as unknown as (typeof dependencias)['inicios'],
    cargaInicial: { obtener: async () => ({ fechaDeInicio: null, cerrada: true }) },
    hechosSinPartida: {
      listar: async (_filtro, _nombres, apartar) => {
        apartados.push(apartar);
        return { elementos: [], total: 0, esperanLaApertura: apartar ? 2 : 0 };
      },
      saldosDeBodegaAntesDe: async () => 3,
    },
  }).ejecutar(operadorDePrueba(), { pagina: 1, tamano: 50, ...(codigo ? { codigo } : {}) });
  return { informe, apartados };
}

describe('los saldos de bodega en «Hechos sin partida»', () => {
  it('sin inicio, o sin armar la apertura, se apartan', async () => {
    expect((await ver(null)).apartados).toEqual([{ antesDe: null }]);
    const { informe, apartados } = await ver(inicioDe(false));
    expect(apartados).toEqual([{ antesDe: '2026-01-01' }]);
    expect(informe).toMatchObject({ esperanLaApertura: 2, cargaCerrada: true, saldosFueraDeLaApertura: 0 });
  });

  it('con la apertura armada no se apartan y se cuenta lo que quedó fuera sin Inventarios', async () => {
    const conBodega = await ver(inicioDe(true, ['inventarios']));
    expect(conBodega.apartados).toEqual([null]);
    expect(conBodega.informe.saldosFueraDeLaApertura).toBe(0);
    const { informe } = await ver(inicioDe(true, ['bancos']));
    expect(informe.saldosFueraDeLaApertura).toBe(3);
    expect(informe.avisoDeSaldosFuera).toContain('Hay 3 saldos iniciales de bodega que no entraron');
    expect((await ver(inicioDe(true), 'falta_enlace')).informe.saldosFueraDeLaApertura).toBe(0);
  });
});
