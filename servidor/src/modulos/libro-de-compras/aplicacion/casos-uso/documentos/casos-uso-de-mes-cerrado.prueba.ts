import { beforeEach, describe, expect, it } from 'vitest';
import {
  crearEscenario,
  operador,
  solicitud,
  type EscenarioEnMemoria,
} from '../../../pruebas/escenario-de-documentos-en-memoria.soporte.js';
import { RegistrarDocumento } from './registrar-documento.js';

let escenario: EscenarioEnMemoria;

beforeEach(() => {
  escenario = crearEscenario();
});

const avisosDe = async (fechaEmision: string) => {
  const { avisos } = await new RegistrarDocumento(escenario.dependencias).ejecutar(operador, {
    solicitud: solicitud({ fechaEmision }),
    puedeAjustarRetenciones: false,
  });
  return avisos;
};

describe('registrar la factura de un mes cerrado en Contabilidad', () => {
  it('nombra el mes cerrado y dónde quedará el gasto', async () => {
    escenario.periodosContables.abiertoDesde = '2026-10-01';

    expect(await avisosDe('2026-09-15')).toContain(
      'Septiembre de 2026 ya está cerrado. El gasto se anotará en octubre. Avise a su contador.',
    );
  });

  it('con el mes abierto no dice que esté cerrado', async () => {
    expect((await avisosDe('2026-09-15')).join(' ')).not.toContain('ya está cerrado');
  });
});
