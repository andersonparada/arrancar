import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ConfirmarAnulacionConConstancia } from './confirmar-anulacion.js';

const operador = operadorDePrueba();
const pedido = { solicitudId: 'una', constancia: { contenido: Buffer.from('x'), nombre: null } };

const casoCon = (operacion: 'emitir' | 'anular', escrito: string[]) =>
  new ConfirmarAnulacionConConstancia({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    bandeja: { tomarParaResolver: async () => ({ operacion }) as never },
    envio: {
      buscar: async () => ({ solicitadaPor: operador.usuarioId, conexionId: 'c' }) as never,
      marcarAnulada: async () => void escrito.push('anulada'),
    } as never,
    conexiones: { consultar: async () => ({ esDePractica: false }) as never },
    constancias: {
      revisar: async () => ({}) as never,
      guardarRevisado: async () => (escrito.push('constancia'), { id: 'a' }) as never,
    },
    auditoria: { registrar: async () => {} } as never,
    resuelven: { conElPermiso: async () => [operador.usuarioId, 'otra'] },
    despertador: { despertar: () => {} },
  });

describe('confirmar una anulación con su constancia', () => {
  it('no sirve para lo que se estaba emitiendo', async () => {
    const escrito: string[] = [];

    await expect(casoCon('emitir', escrito).ejecutar(operador, pedido)).rejects.toMatchObject({
      codigo: 'solicitud_ya_resuelta',
    });
    expect(escrito).toEqual([]);
  });

  it('quien la pidió no la confirma si hay otra persona que pueda', async () => {
    const escrito: string[] = [];

    await expect(casoCon('anular', escrito).ejecutar(operador, pedido)).rejects.toMatchObject({
      codigo: 'no_resuelve_lo_propio',
    });
    expect(escrito).toEqual([]);
  });
});
