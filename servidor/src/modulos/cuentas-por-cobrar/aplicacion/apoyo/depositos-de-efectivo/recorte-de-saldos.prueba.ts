import { describe, expect, it } from 'vitest';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { DatosDeDepositoDto } from '../../dto/deposito-de-efectivo.dto.js';
import { PERMISO_DE_VER_SALDOS, RecorteDeSaldosDelDeposito } from './recorte-de-saldos.js';

const operador = { usuarioId: 'u', empresaId: 'e', cuentaId: 'c', esSuperacceso: false };
const deposito = { id: 'd', excesoSobreLoGuardado: '5.00', sobreElTopeDeHoy: '0.00' } as DatosDeDepositoDto;

const recorteCon = (directos: string[]) =>
  new RecorteDeSaldosDelDeposito({
    enCuenta: async () => ({ roles: [], directos }) as unknown as AsignacionesDelUsuario,
  });

describe('quién ve cuánto pasó de lo guardado', () => {
  it('se quita a quien solo ve los cobros', async () => {
    const visto = await recorteCon(['cuentas-por-cobrar.cobros.ver']).aUno(operador, deposito);

    expect(visto).toEqual({ id: 'd' });
  });

  it('lo ve quien ve el saldo del dinero guardado', async () => {
    expect(await recorteCon([PERMISO_DE_VER_SALDOS]).aUno(operador, deposito)).toEqual(deposito);
  });
});
