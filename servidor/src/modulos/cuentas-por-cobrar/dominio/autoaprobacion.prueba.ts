import { describe, expect, it } from 'vitest';
import type { ReglaDeAccion } from './acciones-autorizables.js';
import { exigirQueSePuedaAutoaprobar, type EntornoDeAutoaprobacion } from './autoaprobacion.js';
import {
  AutoanulacionNoPermitida,
  AutoaprobacionBloqueada,
  AutoaprobacionNoPermitida,
} from './errores-de-autorizaciones.js';

const regla = (cambios: Partial<ReglaDeAccion> = {}): ReglaDeAccion => ({
  permiso: 'p',
  soloOtraPersona: false,
  esAnulacion: false,
  ...cambios,
});

const entorno = (cambios: { otras?: boolean; quitado?: boolean } = {}): EntornoDeAutoaprobacion => ({
  hayOtrasPersonas: async () => cambios.otras ?? false,
  bloqueadaHasta: async () => (cambios.quitado ? { hasta: new Date('2027-01-26T15:00:00Z'), comprobada: true } : null),
});

describe('exigirQueSePuedaAutoaprobar', () => {
  it('en un negocio de una sola persona se puede', async () => {
    await expect(exigirQueSePuedaAutoaprobar(regla(), entorno())).resolves.toBeUndefined();
  });

  it('con otra persona que puede autorizar no se puede, y una anulación responde autoanulación', async () => {
    await expect(exigirQueSePuedaAutoaprobar(regla(), entorno({ otras: true }))).rejects.toBeInstanceOf(
      AutoaprobacionNoPermitida,
    );
    await expect(
      exigirQueSePuedaAutoaprobar(regla({ esAnulacion: true }), entorno({ otras: true })),
    ).rejects.toBeInstanceOf(AutoanulacionNoPermitida);
  });

  it('una acción de solo otra persona nunca se autoaprueba y ni consulta el entorno', async () => {
    const consultas: string[] = [];
    const espia: EntornoDeAutoaprobacion = {
      hayOtrasPersonas: async () => (consultas.push('otras'), false),
      bloqueadaHasta: async () => (consultas.push('quitado'), null),
    };

    await expect(exigirQueSePuedaAutoaprobar(regla({ soloOtraPersona: true }), espia)).rejects.toBeInstanceOf(
      AutoaprobacionNoPermitida,
    );
    expect(consultas).toEqual([]);
  });

  it('si se quitó el acceso a otra persona con el permiso se bloquea 30 días (VU-P8)', async () => {
    const intento = exigirQueSePuedaAutoaprobar(regla(), entorno({ quitado: true }));

    await expect(intento).rejects.toBeInstanceOf(AutoaprobacionBloqueada);
    await expect(intento).rejects.toThrow('hasta el 26/01/2027');
  });
});
