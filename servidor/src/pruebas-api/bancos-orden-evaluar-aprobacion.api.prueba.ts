/**
 * AB-4: la orden `bancos.evaluar_aprobacion` (diseño de aprobaciones §3.8): responde con el mismo evaluador de la pantalla
 * (variables, niveles y acumulado por beneficiario) y no crea nada.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/bancos.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCheques } from './soporte/escenario-de-impresion-de-cheques.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCheques;
let operador: Operador;

beforeAll(async () => {
  e = await EscenarioDeCheques.preparar(entorno, 'abordenevalua');
  operador = await operadorDeLaCuenta(e.cuenta);
});

beforeEach(async () => {
  await fijarAprobaciones(entorno, e.cuenta.empresaId, {
    ...SIN_APROBACIONES,
    cheques: true,
    niveles: NIVELES_DE_PRUEBA,
  });
});

const evaluar = (cambios: Record<string, unknown> = {}) =>
  mediador.enviar(operador, 'bancos.evaluar_aprobacion', {
    tipo: 'cheque',
    cuentaBancariaId: e.cuentaBancariaId,
    beneficiario: 'Proveedor de la orden',
    montoCentavos: 30_000,
    fecha: '2026-02-03',
    ...cambios,
  } as never);

describe('bancos.evaluar_aprobacion', () => {
  it('con la variable de cheques apagada no aplica', async () => {
    await fijarAprobaciones(entorno, e.cuenta.empresaId, SIN_APROBACIONES);

    expect(await evaluar()).toEqual({ aplica: false, aprobadores: 0 });
  });

  it('bajo el primer nivel no aplica y en el umbral exacto pide una persona', async () => {
    expect(await evaluar({ montoCentavos: 24_999 })).toEqual({ aplica: false, aprobadores: 0 });
    expect(await evaluar({ montoCentavos: 25_000 })).toEqual({ aplica: true, aprobadores: 1 });
  });

  it('desde el segundo nivel pide dos personas', async () => {
    expect(await evaluar({ montoCentavos: 100_000 })).toEqual({ aplica: true, aprobadores: 2 });
  });

  it('una nota de débito solo aplica con la variable de notas encendida', async () => {
    expect(await evaluar({ tipo: 'nota_de_debito' })).toEqual({ aplica: false, aprobadores: 0 });

    await fijarAprobaciones(entorno, e.cuenta.empresaId, { notas_de_debito: true });

    expect(await evaluar({ tipo: 'nota_de_debito' })).toEqual({ aplica: true, aprobadores: 1 });
  });

  it('suma lo ya registrado al mismo beneficiario del día, sin importar acentos ni mayúsculas', async () => {
    const chequeId = await e.chequeDe(1);
    const emitido = await e.propietario.post(`/api/bancos/cheques/${chequeId}/emitir`, {
      fecha: '2026-02-03',
      monto: '200.00',
      beneficiario: 'José Álvarez',
      noNegociable: true,
      conceptoId: e.conceptoId,
      referencia: null,
      observaciones: null,
    });
    expect(emitido.estado, JSON.stringify(emitido.cuerpo)).toBe(200);

    expect(await evaluar({ beneficiario: 'JOSE ALVAREZ', montoCentavos: 10_000 })).toEqual({
      aplica: true,
      aprobadores: 1,
    });
    expect(await evaluar({ beneficiario: 'Otra persona', montoCentavos: 10_000 })).toEqual({
      aplica: false,
      aprobadores: 0,
    });
  });

  it('no crea ningún movimiento', async () => {
    const antes = (await e.propietario.get(`/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}`)).cuerpo.saldo;

    await evaluar({ montoCentavos: 100_000 });

    expect((await e.propietario.get(`/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}`)).cuerpo.saldo).toBe(antes);
  });
});
