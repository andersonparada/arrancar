import { beforeEach, describe, expect, it } from 'vitest';
import type { AvisoDeContratoPorCambiar } from '../../puertos/configuracion-y-avisos.js';
import { armarCasosDeContratos, contrato, operador } from './armar-contratos.soporte.js';

let armado = {} as Awaited<ReturnType<typeof armarCasosDeContratos>>;
const recibidos: AvisoDeContratoPorCambiar[] = [];

beforeEach(async () => {
  armado = await armarCasosDeContratos();
  recibidos.length = 0;
  const original = armado.avisos.contratoPorCambiar.bind(armado.avisos);
  armado.avisos.contratoPorCambiar = async (quien, aviso) => {
    recibidos.push(aviso);
    await original(quien, aviso);
  };
});

describe('el aviso de que un contrato se va a cambiar', () => {
  it('anular avisa sin estado futuro y, si un módulo lo rechaza, el contrato sigue vigente', async () => {
    const { casos, base, avisos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    avisos.rechazarCon = new Error('con renta');

    await expect(casos.anular.ejecutar(operador, { contratoId: id, solicitud: { motivo: 'Error' } })).rejects.toThrow(
      'con renta',
    );

    expect(recibidos).toEqual([{ contratoId: id, cambio: 'anular', quedara: null }]);
  });

  it('terminar avisa con el último día y las parcelas que tenía', async () => {
    const { casos, base } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));

    await casos.terminar.ejecutar(operador, { contratoId: id, solicitud: { fecha: '2026-06-30', motivo: 'Fin' } });

    expect(recibidos[0]).toMatchObject({
      contratoId: id,
      cambio: 'terminar',
      quedara: { ultimoDia: '2026-06-30', parcelaIds: base.parcelaIds },
    });
  });

  it('editar avisa con la renta y las parcelas nuevas', async () => {
    const { casos, base } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));

    await casos.editar.ejecutar(operador, { contratoId: id, solicitud: contrato(base, { montoPorPeriodo: '1800' }) });

    expect(recibidos[0]).toMatchObject({
      cambio: 'editar',
      quedara: { clase: 'arrendamiento', formaDeRenta: 'dinero', parcelaIds: base.parcelaIds },
    });
  });
});
