import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { documentoSembrado } from '../../../pruebas/dobles-de-aplicaciones.js';
import type { PagoPorEvaluar } from '../../puertos/puertos-de-pagos.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';
import { RevisorDeAutorizador } from './revisor-de-autorizador.js';

const operador = { usuarioId: 'u-paga', cuentaId: 'c', empresaId: 'e', esSuperacceso: false } as Operador;

const pago: PagoPorEvaluar = {
  tipo: 'cheque',
  beneficiario: 'Agro S.A.',
  montoCentavos: 30_000,
  fecha: '2026-11-10',
};

const linea = (autorizadoPor: string | null): LineaRevisada =>
  ({ fila: { documento: documentoSembrado({ serie: 'S', numero: '15', autorizadoPor }) } }) as LineaRevisada;

/** Un Bancos que contesta lo pedido y cuenta cuántas veces le preguntaron. */
function bancosQueContesta(aplica: boolean) {
  const preguntas: PagoPorEvaluar[] = [];
  return {
    preguntas,
    evaluarAprobacion: async (_: Operador, evaluado: PagoPorEvaluar) => {
      preguntas.push(evaluado);
      return { aplica, aprobadores: aplica ? (1 as const) : (0 as const) };
    },
  };
}

describe('RevisorDeAutorizador', () => {
  it('rechaza si quien paga autorizó un cargo y el pago pide aprobación, y nombra la factura', async () => {
    const bancos = bancosQueContesta(true);

    const exigir = new RevisorDeAutorizador(bancos).exigir(operador, {
      lineas: [linea('otra'), linea('u-paga')],
      pago,
    });

    await expect(exigir).rejects.toMatchObject({
      codigo: 'autorizador_no_paga',
      message: expect.stringContaining('S-15'),
    });
    expect(bancos.preguntas).toEqual([pago]);
  });

  it('deja pasar si el pago no pide aprobación', async () => {
    const bancos = bancosQueContesta(false);

    await expect(
      new RevisorDeAutorizador(bancos).exigir(operador, { lineas: [linea('u-paga')], pago }),
    ).resolves.toBeUndefined();
  });

  it('si quien paga no autorizó ningún cargo, ni siquiera pregunta a Bancos', async () => {
    const bancos = bancosQueContesta(true);

    await new RevisorDeAutorizador(bancos).exigir(operador, { lineas: [linea('otra'), linea(null)], pago });

    expect(bancos.preguntas).toEqual([]);
  });
});
