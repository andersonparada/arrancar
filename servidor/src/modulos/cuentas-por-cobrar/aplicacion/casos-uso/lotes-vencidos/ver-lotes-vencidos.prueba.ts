import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PreparadorDeVencidos, VencidosDeLaOperacion } from '../../apoyo/vencidos/preparador-de-vencidos.js';
import type { OperacionConVencidos } from '../../dto/lotes-vencidos.dto.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { VerLotesVencidos } from './ver-lotes-vencidos.js';

const vencidos = {
  caja: { id: 'caja', clase: 'con_turno' },
  cliente: 'Cliente de mostrador',
  motivo: null,
  detalle: { lotes: [], montoEnCentavos: 1000 },
} as unknown as VencidosDeLaOperacion;

describe('VerLotesVencidos', () => {
  it('dice que lo pide el usuario de la sesión', async () => {
    const preguntados: string[] = [];
    const ver = new VerLotesVencidos({
      guardia: guardiaDePrueba(),
      preparador: { calcular: async () => vencidos } as unknown as PreparadorDeVencidos,
      permisosDeUsuario: { enCuenta: async () => ({ roles: [], directos: [] }) },
      autorizantes: { hayQuienAutorice: async () => true },
      solicitantes: {
        delUsuario: async (usuarioId) => {
          preguntados.push(usuarioId);
          return { nombres: 'Juan', apellidos: 'Pérez', usuario: 'jperez' };
        },
      },
    });

    const vista = await ver.ejecutar({ usuarioId: 'sesion' } as Operador, {} as OperacionConVencidos);

    expect(vista).toMatchObject({ solicitante: 'Juan Pérez (jperez)', monto: '10.00' });
    expect(preguntados).toEqual(['sesion']);
  });
});
