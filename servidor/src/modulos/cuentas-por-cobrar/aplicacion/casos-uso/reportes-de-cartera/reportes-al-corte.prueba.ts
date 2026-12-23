import { describe, expect, it } from 'vitest';
import { operadorDePrueba, RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { cargo, recibo } from '../../../dominio/reportes-de-cartera/reportes-de-cartera.soporte.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import type { ConsultasDeReportesDeCartera } from '../../puertos/puertos-de-reportes-de-cartera.js';
import { ReporteDeDocumentosPorVencer } from './reportes-al-corte.js';

const control = { clase: 'control' as const };
const cartera = {
  documentos: [
    cargo({ vencimiento: '2026-03-30', saldoCentavos: 50000 }),
    cargo({ ...control, vencimiento: '2026-03-25', saldoCentavos: 30000 }),
    cargo({ ...control, vencimiento: '2026-03-01', saldoCentavos: 20000 }),
    cargo({ ...control, vencimiento: '2026-05-19', saldoCentavos: 40000 }),
  ],
  recibos: [recibo({ ...control, saldoCentavos: 5000 })],
};

const caso = new ReporteDeDocumentosPorVencer({
  guardia: guardiaDePrueba(),
  reloj: new RelojFijo('2026-03-20'),
  consultas: {
    carteraAl: async () => cartera,
    cliente: async () => ({ clienteNombre: 'Ana', nit: null }),
  } as unknown as ConsultasDeReportesDeCartera,
});

describe('documentos por vencer: lo que dejan fuera los filtros', () => {
  it('es solo lo de la otra clase que vence en el mismo plazo', async () => {
    const reporte = await caso.ejecutar(operadorDePrueba(), { clase: 'formal', dias: 30, clienteId: 'c1' });
    expect(reporte).toMatchObject({ total: '500.00', excluido: { porCobrar: '300.00' } });
    expect(reporte.filtros).toBe(
      'Cliente: Ana · Clase: solo formales (incluye saldos iniciales) · Vencen en los próximos: 30 días',
    );
  });

  it('sin filtro de clase no hay nada fuera', async () => {
    const reporte = await caso.ejecutar(operadorDePrueba(), { clase: 'todas', dias: 30 });
    expect(reporte.excluido).toBeNull();
  });
});
