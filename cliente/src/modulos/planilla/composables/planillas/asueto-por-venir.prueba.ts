import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RevisionDeLaPlanilla } from '../../servicios/revision.api';
import { aprobacionCerrada, datosDeAprobacion, motivosPedidos, problemasDeAprobacion } from './aprobacion-de-planilla';
import { impideElAsuetoPorVenir, textosDeAsuetosPorVenir } from './avisos-de-la-revision';

const revision = (regla: 'avisar' | 'pedir_motivo' | 'impedir', personas = 12) =>
  ({
    diasSinAnotar: { cuadrillas: [], personas: [] },
    personasSinIgss: [],
    asuetosPorVenir: [{ fecha: '2026-12-25', personas }],
    reglaDeAsuetoPorVenir: regla,
  }) as unknown as RevisionDeLaPlanilla;

describe('el asueto que todavía no llega', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('avisa con la fecha, las personas y cómo corregir', () => {
    const [aviso] = textosDeAsuetosPorVenir(revision('avisar'));

    expect(aviso?.texto).toContain('asueto del 25/12/2026, que todavía no llega, a 12 personas.');
    expect(aviso?.texto).toContain('complementaria');
    expect(textosDeAsuetosPorVenir(revision('avisar', 1))[0]?.texto).toContain('a 1 persona.');
    expect(impideElAsuetoPorVenir(revision('avisar'))).toBe(false);
    expect(impideElAsuetoPorVenir(revision('impedir'))).toBe(true);
  });

  it('pide el motivo solo si la empresa lo exige', () => {
    expect(motivosPedidos(null, null, revision('avisar')).asuetoPorVenir).toBeUndefined();
    const pedidos = motivosPedidos(null, null, revision('pedir_motivo'));

    expect(problemasDeAprobacion(aprobacionCerrada(), pedidos)).toHaveProperty('motivoAsuetoPorVenir');
    const edicion = { ...aprobacionCerrada(), motivoAsuetoPorVenir: ' Se paga antes de salir ' };
    expect(datosDeAprobacion(edicion, pedidos).motivoAsuetoPorVenir).toBe('Se paga antes de salir');
  });
});
