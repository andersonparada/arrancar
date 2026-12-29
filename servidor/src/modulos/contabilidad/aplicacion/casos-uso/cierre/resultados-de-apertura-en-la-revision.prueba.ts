import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeCierre,
  operador,
  type EscenarioDeCierre,
} from '../../../pruebas/escenario-de-cierre.soporte.js';

let escenario: EscenarioDeCierre;

beforeEach(async () => {
  escenario = await armarEscenarioDeCierre();
});

describe('las ventas y gastos de la apertura en la revisión de un mes', () => {
  it('si la contabilidad empieza el 1 de enero y trae gastos, avisa sin pedir motivo', async () => {
    escenario.consultas.resultados = { hayVentasOGastos: true, hayResultadoDelEjercicio: false };

    const revision = await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 1 });

    expect(revision.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'apertura_con_resultados_del_anio_anterior', nivel: 'aviso' }),
    );
    expect(revision.exigeMotivo).toBe(false);
  });
});
