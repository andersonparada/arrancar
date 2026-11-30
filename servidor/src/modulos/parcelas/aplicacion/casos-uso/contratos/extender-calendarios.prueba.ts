import { beforeEach, describe, expect, it } from 'vitest';
import { armarCasosDeContratos, contrato, operador } from './armar-contratos.soporte.js';
import { extenderLosCalendarios } from './calendario-de-rentas.js';

let armado = {} as Awaited<ReturnType<typeof armarCasosDeContratos>>;

beforeEach(async () => {
  armado = await armarCasosDeContratos();
});

describe('extender los calendarios', () => {
  it('no agrega cuotas a un contrato que terminó mientras se listaba', async () => {
    const { casos, base, cuotas, dependencias } = armado;
    const { id } = await casos.registrar.ejecutar(
      operador,
      contrato(base, { fechaDeFin: null, fechaDeInicio: '2026-11-01' }),
    );
    await casos.terminar.ejecutar(operador, { contratoId: id, solicitud: { fecha: '2026-11-30', motivo: 'Acuerdo' } });
    const antes = (await cuotas.todasDelContrato(id)).length;
    const consultasDeCuotas = { ...cuotas, calendariosPorExtender: async () => [{ contratoId: id }] };

    const extendidos = await extenderLosCalendarios(
      { ...dependencias, consultasDeCuotas } as unknown as Parameters<typeof extenderLosCalendarios>[0],
      operador,
    );

    expect(extendidos).toBe(0);
    expect(await cuotas.todasDelContrato(id)).toHaveLength(antes);
  });
});
