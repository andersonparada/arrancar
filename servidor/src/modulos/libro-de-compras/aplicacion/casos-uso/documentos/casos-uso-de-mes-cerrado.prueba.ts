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

describe('la factura de un año anterior', () => {
  const avisosDelAnio = async () => {
    const avisos = await avisosDe('2025-12-15');
    return avisos.filter((aviso) => aviso.includes('año que puede estar cerrado'));
  };

  it('sin Contabilidad avisa del año: no se puede saber si está cerrado', async () => {
    expect(await avisosDelAnio()).toHaveLength(1);
  });

  it('con Contabilidad y su mes abierto no avisa: la partida queda en su mes', async () => {
    escenario.periodosContables.abiertoDesde = '2025-01-01';
    escenario.inicioDeLaContabilidad.desde = '2025-01-01';

    expect(await avisosDelAnio()).toEqual([]);
  });

  it.each([null, '2026-01-01'])(
    'con Contabilidad que empieza en %s no lleva ese mes y avisa del año',
    async (inicio) => {
      escenario.periodosContables.abiertoDesde = '2025-01-01';
      escenario.inicioDeLaContabilidad.desde = inicio;

      expect(await avisosDelAnio()).toHaveLength(1);
    },
  );

  it('con su mes cerrado nombra el mes en lugar del año', async () => {
    escenario.periodosContables.abiertoDesde = '2026-01-01';

    const avisos = (await avisosDe('2025-12-15')).join(' ');

    expect(avisos).toContain('Diciembre de 2025 ya está cerrado. El gasto se anotará en enero.');
    expect(avisos).not.toContain('año que puede');
  });
});
