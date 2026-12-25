/** CT-TER-B: asignar solo el tercero después de reclasificar no se asienta antes de que el monto entrara a la cuenta. */
import { describe, expect, it } from 'vitest';
import {
  cuentas,
  de,
  e,
  reclasificada,
  registrada,
  usarEscenarioDeReclasificacion,
} from '../../../pruebas/escenario-de-reclasificacion.soporte.js';

usarEscenarioDeReclasificacion();

const delMovimientoDeEnero = (cambios: Record<string, unknown>) => ({ fechaOriginal: '2026-01-15', ...cambios });
const asignacion = (concepto: string) =>
  delMovimientoDeEnero({ ...de(concepto, concepto), terceroDespues: 'cliente-1' });
const ultima = () => e.partidasAutomaticas().at(-1)!;

describe('asignar solo el tercero', () => {
  it('sin reclasificación previa lleva la fecha del movimiento', async () => {
    await e.avisar(registrada('2026-01-15'));

    await e.avisar(reclasificada('2026-03-05', asignacion('x')));

    expect(ultima().fecha).toBe('2026-01-15');
  });

  it('después de reclasificar en febrero, no va antes de la reclasificación y solo cambia de quién es', async () => {
    await e.avisar(registrada('2026-01-15'));
    await e.avisar(reclasificada('2026-02-10', delMovimientoDeEnero(de('x', 'y'))));

    await e.avisar(reclasificada('2026-03-05', asignacion('y')));

    expect(ultima().fecha).toBe('2026-02-10');
    expect(ultima().lineas).toEqual([
      expect.objectContaining({ cuentaId: cuentas.d, haber: 100_000, terceroId: null }),
      expect.objectContaining({ cuentaId: cuentas.d, debe: 100_000, terceroId: 'cliente-1' }),
    ]);
  });
});
