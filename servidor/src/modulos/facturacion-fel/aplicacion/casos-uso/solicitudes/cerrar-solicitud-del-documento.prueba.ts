import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CerrarSolicitudDelDocumento } from './cerrar-solicitud-del-documento.js';

const operador = { empresaId: 'e' } as Operador;
const dueno = { recurso: 'cuentas-por-cobrar.ventas', documentoId: 'v' };

describe('cerrar la solicitud de un documento', () => {
  it('si el certificador la rechaza mientras se mira, espera a que el rechazo se anote', async () => {
    let rechazada = false;
    const atenderRechazadas = vi.fn();
    const cerrar = new CerrarSolicitudDelDocumento({
      unidadDeTrabajo: { ejecutar: (_: unknown, trabajo: () => Promise<unknown>) => trabajo() } as never,
      auditoria: { registrar: vi.fn() } as never,
      solicitudes: {
        viva: async () => {
          rechazada = true;
          return null;
        },
        hayRechazoSinEntregar: async () => rechazada,
        atenderRechazadas,
      } as never,
    });

    await expect(cerrar.ejecutar(operador, dueno)).rejects.toMatchObject({ codigo: 'solicitud_en_curso' });
    expect(atenderRechazadas).not.toHaveBeenCalled();
  });
});
