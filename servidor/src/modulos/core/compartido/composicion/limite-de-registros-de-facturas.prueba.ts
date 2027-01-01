import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { limiteDeRegistrosDeFacturas, REGISTROS_SIN_GUARDAR_POR_MINUTO } from './limite-de-registros-de-facturas.js';

const limiteNuevo = () => limiteDeRegistrosDeFacturas({ server: {} } as unknown as FastifyInstance);

type Limite = ReturnType<typeof limiteNuevo>;

const apartarVarios = async (limite: Limite, cuantos: number): Promise<void> => {
  for (let i = 0; i < cuantos; i += 1) await limite.apartar(solicitud());
};

/** Lo que el límite lee de una solicitud ya protegida. */
const solicitud = () =>
  ({
    contexto: {
      usuario: { id: 'usuario', esSuperacceso: false },
      empresa: { id: 'empresa', cuentaId: 'cuenta' },
      permisos: new Set<string>(),
      recursosAlcanceTotal: [],
    },
    log: { warn: () => {}, error: () => {} },
  }) as unknown as FastifyRequest;

const guardada = { statusCode: 201 } as FastifyReply;

afterEach(() => vi.useRealTimers());

describe('el límite de registros de facturas sin guardar', () => {
  it('descontar una solicitud que tardó más de un minuto no borra el intento de otra', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const limite = limiteNuevo();
    const lenta = solicitud();
    await limite.contar(lenta);
    vi.setSystemTime(Date.now() + 61_000);
    await apartarVarios(limite, REGISTROS_SIN_GUARDAR_POR_MINUTO - 1);
    await limite.contar(solicitud());

    await limite.descontar(lenta, guardada, null);

    await expect(limite.exigirCupo(solicitud())).rejects.toMatchObject({ codigo: 'demasiados_registros_de_facturas' });
  });

  it('lo guardado se descuenta', async () => {
    const limite = limiteNuevo();
    await apartarVarios(limite, REGISTROS_SIN_GUARDAR_POR_MINUTO - 1);
    const una = solicitud();
    await limite.contar(una);

    await limite.descontar(una, guardada, null);

    await expect(limite.exigirCupo(solicitud())).resolves.toBeUndefined();
  });

  it('lo apartado a la vez comparte el cupo: solo pasan los que caben', async () => {
    const limite = limiteNuevo();

    const intentos = Array.from({ length: REGISTROS_SIN_GUARDAR_POR_MINUTO + 20 }, () => limite.apartar(solicitud()));
    const resultados = await Promise.allSettled(intentos);

    expect(resultados.filter(({ status }) => status === 'fulfilled')).toHaveLength(REGISTROS_SIN_GUARDAR_POR_MINUTO);
  });
});
