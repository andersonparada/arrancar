import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';
import { pagarElReintegro } from './pago-del-reintegro.js';

const operador = { empresaId: 'e', usuarioId: 'u' } as Operador;
const pedido = {
  antes: { trabajadorId: 't' },
  solicitud: { monto: '300', motivo: 'Se descontó de más', forma: 'cheque' as const, chequeraId: 'h' },
  reintegroId: 'r',
  montoCentavos: 30_000,
  fecha: '2026-12-21',
} as never;

function dependencias(aplica: boolean) {
  const creado: string[] = [];
  const deps = {
    bancos: {
      estaActivo: async () => true,
      evaluarAprobacion: async () => ({ aplica, aprobadores: aplica ? 1 : 0 }),
      emitirCheque: async () => {
        creado.push('cheque');
        return { movimientoId: 'm', avisos: ['El cheque posfechado no tiene fondos'] };
      },
    },
    politicas: { formaDeReintegro: async () => 'por_bancos', separacionDeFunciones: async () => 'avisar' },
    consultas: { nombreDelTrabajador: async () => 'Ana' },
    novedadesDeDescuentos: { agregar: async () => (creado.push('novedad'), ['n']) },
  } as unknown as DependenciasDeReintegros;
  return { deps, creado };
}

describe('el pago de un reintegro por Bancos', () => {
  it('devuelve los avisos de Bancos', async () => {
    const pago = await pagarElReintegro(dependencias(false).deps, operador, pedido);

    expect(pago.avisos).toEqual(['El cheque posfechado no tiene fondos']);
  });

  it('con aprobación no emite ni deja novedad', async () => {
    const { deps, creado } = dependencias(true);

    await expect(pagarElReintegro(deps, operador, pedido)).rejects.toMatchObject({
      codigo: 'reintegro_requiere_aprobacion_en_bancos',
    });
    expect(creado).toEqual([]);
  });
});
