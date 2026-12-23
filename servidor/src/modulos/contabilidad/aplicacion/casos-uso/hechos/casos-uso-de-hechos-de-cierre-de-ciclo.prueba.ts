import { describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';

/** Un cierre con diferencia neta 0 pero con ajustes compensados en dos documentos de Inventarios. */
const cierre = {
  ...{ empresaId: 'e', localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz', claseDeCiclo: 'anual' },
  ...{ fecha: '2026-05-10', cierreId: 'cierre-1', diferenciaCentavos: 0, ajustadoCentavos: 0 },
  ...{ absorbidoCentavos: -25_000, aResultadosCentavos: 25_000, deterioroCentavos: 0 },
  documentosDeInventarioIds: ['adicional', 'rebaja'],
};

describe('cierre de ciclo anterior al desglose por salida (CU-CT-c §10)', () => {
  it('reabrirlo deja el cierre y la reapertura sin partida al reprocesar: no se esperan uno al otro', async () => {
    const e = await armarEscenarioDeHechos();
    const alta = eventoRegistrado('cultivos.ciclo_cerrado', cierre);
    const baja = eventoRegistrado('cultivos.ciclo_reabierto', cierre);

    await e.avisar(alta);
    expect(e.hechos.de(alta.id)).toMatchObject({ errorCodigo: 'cierre_pendiente_de_inventarios' });
    await e.avisar(baja);
    await e.reprocesar();

    expect(e.hechos.de(alta.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'sin_partida' });
  });
});
