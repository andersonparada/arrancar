import { describe, expect, it } from 'vitest';
import type {
  BaseMinimaPorPeriodo,
  PeriodoAprobado,
  PersonaDelMes,
} from '../../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import { periodosDelMes } from '../../../dominio/declaraciones/periodos-del-mes.js';
import { proyectarCuotaMinima } from '../../dto/cuota-minima.dto.js';
import { EstimadorDeLaCuotaMinima } from './estimador-de-la-cuota-minima.js';
import { operador } from './dobles-de-declaraciones.soporte.js';

const MES = '2027-03-01';
const semanal: PersonaDelMes = {
  trabajadorId: 't1',
  nombre: 'Semanal',
  salarioCentavos: 117936,
  cuotasCentavos: 18280,
  conPagos: true,
  destino: 'produccion',
  localidadId: 'finca',
  actividad: 'agricola',
  departamentoCodigo: '05',
  grupoId: 'g1',
  periodicidad: 'semanal',
  fechaAncla: '2027-03-01',
  relaciones: [{ desde: '2026-01-05', hasta: null }],
  variasCondiciones: false,
  conSuspension: false,
};
const mensual: PersonaDelMes = { ...semanal, trabajadorId: 't2', grupoId: 'g2', periodicidad: 'mensual' };
const semanas = periodosDelMes(semanal, MES).map((periodo) => ({ grupoId: 'g1', ...periodo }));

function estimador(personas: PersonaDelMes[], periodos: PeriodoAprobado[], base: BaseMinimaPorPeriodo = 'por_dias') {
  return new EstimadorDeLaCuotaMinima({
    consultas: { delMes: async () => ({ personas, periodos }) },
    cifras: {
      parametro: (async (clave: string) => ({ valor: clave === 'igss_laboral_pct' ? '4.8300' : '10.6700' })) as never,
      salarioMinimo: (async () => ({ diario: '126.36', mensual: '3843.44' })) as never,
      circunscripcionDe: (async () => ({ circunscripcion: 2 })) as never,
    },
    politicas: { baseMinimaPorPeriodo: async () => base, toleranciaDeRedondeo: async () => 100 },
  });
}

const pedido = { mes: MES, parcial: false, planillasSinAprobar: 0 };

describe('el estimado del mes', () => {
  it('con todas las planillas suma el ajuste de cada persona', async () => {
    const estimado = await estimador([semanal], semanas).estimar(operador, pedido);
    expect(estimado).toMatchObject({ completo: true, ajusteCentavos: 36560, ajusteMaximoCentavos: 41293 });
  });

  it('si falta una semana o hay planillas sin aprobar no da el ajuste', async () => {
    const falta = await estimador([semanal], semanas.slice(1)).estimar(operador, pedido);
    expect(falta).toMatchObject({ completo: false, ajusteCentavos: null });
    expect(falta.personas[0]).toMatchObject({ calculado: false, ajusteCentavos: 0 });
    const sinAprobar = await estimador([semanal], semanas).estimar(operador, { ...pedido, planillasSinAprobar: 1 });
    expect(sinAprobar.ajusteCentavos).toBeNull();
  });

  it('en el mes en curso estima con las semanas aprobadas y deja fuera el grupo mensual incompleto', async () => {
    const parcial = await estimador([semanal, mensual], semanas.slice(0, 2)).estimar(operador, {
      ...pedido,
      parcial: true,
    });
    expect(parcial.personas.map(({ trabajadorId }) => trabajadorId)).toEqual(['t1']);
    expect(parcial.personas[0]).toMatchObject({ diasDelPeriodo: 14, baseCentavos: 176904 });
  });

  it.each(['por_dias', 'mes_completo'] as const)(
    'en el mes en curso, con las semanas aprobadas pagadas completas no hay ajuste ni máximo (%s)',
    async (base) => {
      // Cobró completos los catorce días aprobados.
      const alDia = { ...semanal, salarioCentavos: 176904, cuotasCentavos: 27420 };
      const parcial = await estimador([alDia], semanas.slice(0, 2), base).estimar(operador, {
        ...pedido,
        parcial: true,
      });
      expect(parcial).toMatchObject({ ajusteCentavos: 0, ajusteMaximoCentavos: 0 });
      const dto = proyectarCuotaMinima(parcial.personas, {
        vista: { verMontos: true },
        completo: false,
        parcial: true,
      });
      expect(dto).toMatchObject({ ajuste: '0.00', podriaPedirMas: null });
      expect(dto.personas[0]).toMatchObject({ ajuste: '0.00', podriaPedirMas: null });
    },
  );
});
