import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReporteDemasiadoGrande } from '../../../dominio/reportes/errores-de-reportes.js';
import type { BalanceDeComprobacionDto } from '../../dto/reporte.dto.js';
import type { BalanceGeneralDto } from '../../dto/estados.dto.js';
import { TOPE_DE_LINEAS_DEL_REPORTE } from '../reportes/dependencias-de-reportes.js';
import type { ExportadorDeReportes, ReporteAExportar } from './exportador-de-reportes.js';
import { ExportarBalanceDeComprobacion } from './exportar-balance-de-comprobacion.js';
import { ExportarBalanceGeneral } from './exportar-balance-general.js';
import { ExportarDiario } from './exportar-diario.js';

const operador = {} as Operador;

/** Un exportador que solo anota lo que le mandan escribir. */
function exportadorDePrueba() {
  const escritos: ReporteAExportar[] = [];
  const exportador = {
    escribir: async (_operador: Operador, reporte: ReporteAExportar) => {
      escritos.push(reporte);
      return Buffer.alloc(0);
    },
  } as unknown as ExportadorDeReportes;
  return { escritos, exportador };
}

const par = { actual: '0.00', anterior: '0.00' };

describe('el Diario en Excel', () => {
  it('rechaza un rango demasiado grande contando las líneas, sin traerlas', async () => {
    let traidas = 0;
    const diario = {
      contarLineas: async () => TOPE_DE_LINEAS_DEL_REPORTE + 1,
      ejecutar: async () => {
        traidas += 1;
        throw new Error('no debe cargar las partidas');
      },
    };

    const exportar = new ExportarDiario(diario as never, exportadorDePrueba().exportador);

    await expect(exportar.ejecutar(operador, { desde: '2026-01-01', hasta: '2026-12-31' })).rejects.toThrow(
      ReporteDemasiadoGrande,
    );
    expect(traidas).toBe(0);
  });
});

describe('un balance que no cuadra', () => {
  const cero = { deudor: '0.00', acreedor: '0.00' };

  it('lo dice al pie del balance de saldos', async () => {
    const balance: BalanceDeComprobacionDto = {
      desde: '2026-01-01',
      hasta: '2026-12-31',
      filas: [],
      totales: { saldoInicial: cero, debe: '1.00', haber: '0.00', saldoFinal: cero },
      cuadra: false,
      ejercicioCerrado: false,
      antesDelCierre: false,
    };
    const { escritos, exportador } = exportadorDePrueba();

    await new ExportarBalanceDeComprobacion({ ejecutar: async () => balance } as never, exportador).ejecutar(operador, {
      hasta: '2026-12-31',
    });

    expect(escritos[0]!.notas).toEqual([expect.stringContaining('El balance no cuadra')]);
  });

  it('lo dice al pie del balance general, y uno que cuadra lleva solo sus notas y el marco', async () => {
    const balance = (cuadra: boolean) =>
      ({
        corte: '2026-12-31',
        corteAnterior: '2025-12-31',
        rotulo: 'Base fiscal',
        renglones: [],
        totalActivo: par,
        totalPasivo: par,
        totalPatrimonio: par,
        cuadra,
        notas: cuadra ? ['Revise «Otros activos»: sale en negativo.'] : [],
      }) as unknown as BalanceGeneralDto;
    const { escritos, exportador } = exportadorDePrueba();

    for (const cuadra of [false, true]) {
      const casos = { ejecutar: async () => balance(cuadra) } as never;
      await new ExportarBalanceGeneral(casos, exportador).ejecutar(operador, { corte: '2026-12-31' });
    }

    expect(escritos[0]!.notas![0]).toContain('El activo no es igual al pasivo más el patrimonio.');
    expect(escritos[1]!.notas).toEqual(['Revise «Otros activos»: sale en negativo.', 'Base fiscal']);
  });
});
