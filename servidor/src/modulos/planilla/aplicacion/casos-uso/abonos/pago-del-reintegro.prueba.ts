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

const deEmbargo = (solicitud: Record<string, unknown>) =>
  ({
    antes: { id: 'd', trabajadorId: 't', clase: 'embargo_comun' },
    solicitud: { monto: '300', motivo: 'Se retuvo de más', ...solicitud },
    reintegroId: 'r',
    montoCentavos: 30_000,
    fecha: '2026-12-21',
  }) as never;

/** La persona ya no tiene relación vigente y no hay finiquito pendiente. */
function deQuienYaNoTrabaja({ conBancos }: { conBancos: boolean }) {
  const { deps, creado } = dependencias(false);
  return {
    creado,
    deps: {
      ...deps,
      bancos: { ...deps.bancos, estaActivo: async () => conBancos },
      devoluciones: { trabajaAun: async () => false },
      reloj: { hoy: async () => '2026-12-21' },
      finiquito: { finiquitoHabilitado: async () => false },
      consultas: { nombreDelTrabajador: async () => 'Ana', seDevuelvenConElFiniquito: async () => new Set() },
    } as unknown as DependenciasDeReintegros,
  };
}

describe('lo retenido de un embargo a quien ya no trabaja aquí', () => {
  it('sin Bancos sale en efectivo, con quien firma de recibido', async () => {
    const { deps, creado } = deQuienYaNoTrabaja({ conBancos: false });

    const pago = await pagarElReintegro(deps, operador, deEmbargo({ recibidoPor: ' Ana Pérez ' }));

    expect(pago).toMatchObject({ forma: 'efectivo', recibidoPor: 'Ana Pérez', novedadId: null, movimientoId: null });
    expect(pago.registraYPaga).toBe(true);
    expect(creado).toEqual([]);
  });

  it('sin decir quién recibe no sale', async () => {
    const { deps } = deQuienYaNoTrabaja({ conBancos: false });

    await expect(pagarElReintegro(deps, operador, deEmbargo({}))).rejects.toMatchObject({
      codigo: 'reintegro_sin_medio',
    });
  });

  it.each(['cheque', 'transferencia', 'por_banco'])(
    'sin Bancos, pedir %s no se vuelve efectivo en silencio',
    async (forma) => {
      const { deps } = deQuienYaNoTrabaja({ conBancos: false });

      const pago = pagarElReintegro(deps, operador, deEmbargo({ forma, recibidoPor: 'Ana Pérez' }));

      await expect(pago).rejects.toMatchObject({ codigo: 'reintegro_sin_medio' });
    },
  );

  it('con Bancos sale por Bancos, nunca con la planilla', async () => {
    const { deps, creado } = deQuienYaNoTrabaja({ conBancos: true });
    const solicitud = deEmbargo({ forma: 'cheque', chequeraId: 'h', conLaPlanilla: true });

    const pago = await pagarElReintegro(deps, operador, solicitud);

    expect(pago.forma).toBe('cheque');
    expect(creado).toEqual(['cheque']);
  });
});
