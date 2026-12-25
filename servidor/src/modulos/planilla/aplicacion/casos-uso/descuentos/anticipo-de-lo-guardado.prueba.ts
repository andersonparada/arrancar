import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { PagadorDeAnticipos, type OrdenDeAnticipo } from './pagador-de-anticipos.js';

const conBancos = { estaActivo: async () => true } as never;
const pagador = new PagadorDeAnticipos(
  conBancos,
  { nombreDelTrabajador: async () => 'Ana' },
  { umbralDeBancarizacion: async () => 3_000_000 },
);
const pagar = (solicitud: Partial<OrdenDeAnticipo['solicitud']>) =>
  pagador.pagar(operadorDePrueba(), {
    ...{ monto: 20000, fecha: '2027-01-10', documentoId: 'd' },
    solicitud: { trabajadorId: 't', forma: 'efectivo_sin_banco', pagador: 'Caja', constancia: 'firma', ...solicitud },
  });

describe('anticipo del dinero guardado', () => {
  it('se entrega en efectivo aunque Bancos esté activo', async () => {
    await expect(pagar({})).rejects.toMatchObject({ codigo: 'pago_sin_banco_con_bancos_activo' });
    await expect(pagar({ delDineroGuardado: true })).resolves.toMatchObject({
      pago: { forma: 'efectivo_sin_banco', movimientoId: null },
    });
  });

  it('no se combina con un cheque ni una transferencia', async () => {
    await expect(pagar({ forma: 'cheque', delDineroGuardado: true })).rejects.toMatchObject({
      codigo: 'anticipo_invalido',
    });
  });
});
