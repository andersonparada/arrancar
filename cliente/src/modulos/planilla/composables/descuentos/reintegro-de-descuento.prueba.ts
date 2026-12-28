import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import {
  avisoAlAnularReintegro,
  comoSePagaSinBancos,
  sePuedePasarAlFiniquito,
  datosDelReintegro,
  erroresDeReintegro,
  exitoAlAnularReintegro,
  ofreceConLaPlanilla,
  maximoAReintegrar,
  reintegroNuevo,
  resumenDelReintegro,
  textoDelReintegro,
  verReintegrosDe,
} from './reintegro-de-descuento';
import { reintegroDeEmbargo } from './reintegro-de-embargo';

beforeEach(() => setActivePinia(createPinia()));

const descuento = (cambios: Partial<Descuento> = {}): Descuento =>
  ({
    id: 'd1',
    estado: 'vigente',
    descontado: '300.00',
    reintegrado: '50.00',
    saldo: '200.00',
    ...cambios,
  }) as Descuento;

const nuevo = (porBancos = false) => reintegroNuevo({ descuento: descuento(), persona: 'Ana', porBancos });
const permisos = { verMontos: true, reintegrar: true };

describe('reintegros', () => {
  it('lo más que se devuelve es lo descontado sin reintegrar, o lo cobrado de más si ya terminó', () => {
    expect(maximoAReintegrar(descuento())).toBe(250);
    expect(maximoAReintegrar(descuento({ estado: 'terminado', saldo: '0.00' }))).toBe(0);
    expect(maximoAReintegrar(descuento({ estado: 'terminado', saldo: '-25.00' }))).toBe(25);
    expect(maximoAReintegrar(descuento({ estado: 'anulado' }))).toBe(0);
  });

  it('el botón sale si hay algo que devolver o ya se devolvió algo, y nunca sin ver montos', () => {
    const cerrado = descuento({ estado: 'terminado', saldo: '0.00' });
    expect(verReintegrosDe(cerrado, permisos)).toBe(true);
    expect(verReintegrosDe({ ...cerrado, reintegrado: '0.00' }, permisos)).toBe(false);
    expect(verReintegrosDe(descuento(), { verMontos: false, reintegrar: true })).toBe(false);
  });

  it('revisa monto, motivo y el medio solo cuando va por Bancos', () => {
    expect(Object.keys(erroresDeReintegro(nuevo())).sort()).toEqual(['monto', 'motivo']);
    expect(erroresDeReintegro({ ...nuevo(true), monto: '10', motivo: 'Se cobró dos veces' })).toEqual({
      cuentaBancariaId: expect.any(String),
    });
    expect(erroresDeReintegro({ ...nuevo(), monto: '251', motivo: 'Se cobró dos veces' }).monto).toContain('250');
  });

  it('con la planilla no manda medio; por Bancos manda solo el de su forma', () => {
    const base = { ...nuevo(), monto: ' 10.5 ', motivo: 'Se cobró dos veces' };
    expect(datosDelReintegro(base)).toEqual({ monto: '10.5', fecha: null, motivo: 'Se cobró dos veces' });
    const cheque = { ...base, porBancos: true, forma: 'cheque' as const, chequeraId: 'h1', cuentaBancariaId: 'c1' };
    // Sin las claves vacías: la API rechaza un null en la cuenta, la chequera o la referencia.
    const comun = { monto: '10.5', fecha: null, motivo: 'Se cobró dos veces' };
    expect(datosDelReintegro(cheque)).toStrictEqual({ ...comun, forma: 'cheque', chequeraId: 'h1' });
    const transferencia = { ...cheque, forma: 'transferencia' as const, referencia: '  ' };
    expect(datosDelReintegro(transferencia)).toStrictEqual({
      ...comun,
      forma: 'transferencia',
      cuentaBancariaId: 'c1',
    });
    expect(resumenDelReintegro(base)).toContain('siguiente planilla');
  });
});

describe('cuando Bancos pide aprobación', () => {
  const base = {
    ...reintegroNuevo({ descuento: descuento(), persona: 'Ana', porBancos: true, cuentaBancariaId: 'c1' }),
    monto: '10',
    motivo: 'Se cobró dos veces',
  };

  it('solo manda «con la planilla» si se elige', () => {
    expect(datosDelReintegro(base)).not.toHaveProperty('conLaPlanilla');
    expect(datosDelReintegro({ ...base, conLaPlanilla: true })).toMatchObject({
      forma: 'transferencia',
      conLaPlanilla: true,
    });
  });

  it('el resumen dice que se paga con la siguiente planilla', () => {
    expect(resumenDelReintegro({ ...base, conLaPlanilla: true })).toContain('con la siguiente planilla');
  });

  it('lo que no se ha pagado se muestra pendiente', () => {
    const reintegro = { fecha: '2026-03-09', monto: '10.00', forma: 'en_planilla' as const };
    expect(textoDelReintegro({ ...reintegro, pendienteDePago: true } as never)).toContain('pendiente');
    expect(textoDelReintegro({ ...reintegro, pendienteDePago: false } as never)).not.toContain('pendiente');
    expect(textoDelReintegro({ ...reintegro, pendienteDePago: true } as never, true)).toContain('en el finiquito');
  });
});

describe('con la relación terminada', () => {
  const terminado = {
    ...reintegroNuevo({ descuento: descuento({ seDevuelveConElFiniquito: true }), persona: 'Ana', porBancos: true }),
    monto: '10',
    motivo: 'Se cobró dos veces',
  };

  it('se ofrece devolverlo con el finiquito sin esperar a Bancos', () => {
    expect(ofreceConLaPlanilla(terminado)).toBe(true);
    expect(ofreceConLaPlanilla(nuevo(true))).toBe(false);
  });

  it('al elegirlo no pide forma ni cuenta y lo dice', () => {
    const elegido = { ...terminado, conLaPlanilla: true };
    expect(erroresDeReintegro(elegido)).toEqual({});
    expect(datosDelReintegro(elegido)).toEqual({
      monto: '10',
      fecha: null,
      motivo: 'Se cobró dos veces',
      conLaPlanilla: true,
    });
    expect(resumenDelReintegro(elegido)).toContain('finiquito');
  });

  it('sin Bancos la ventana y el resumen dicen finiquito o complementaria, no la siguiente planilla', () => {
    const sinBancos = { ...terminado, porBancos: false };
    expect(comoSePagaSinBancos(sinBancos)).toContain('en el finiquito o en una planilla complementaria');
    expect(resumenDelReintegro(sinBancos)).toContain('en el finiquito o en una planilla complementaria');
    expect(resumenDelReintegro(sinBancos)).not.toContain('siguiente planilla');
    expect(comoSePagaSinBancos(nuevo())).toContain('siguiente planilla');
  });

  it('antes y después de anular uno por pagar explica el camino completo', () => {
    expect(sePuedePasarAlFiniquito(terminado)).toBe(true);
    expect(sePuedePasarAlFiniquito({ ...terminado, porBancos: false })).toBe(false);
    expect(avisoAlAnularReintegro('por_pagar', true)).toBe(
      'Este reintegro todavía no se paga. Si se le debe a la persona, páguelo; o, para devolverlo con el finiquito, anúlelo y regístrelo enseguida con "Devolverlo con el finiquito". Si solo lo anula, la persona se queda sin ese dinero. Anúlelo sin registrarlo de nuevo solo si fue un error',
    );
    expect(exitoAlAnularReintegro('por_pagar', true)).toBe(
      'Reintegro anulado. No se había pagado: no se movió dinero ni cambió el saldo. Si se le debe a la persona, regístrelo ahora con "Devolverlo con el finiquito"',
    );
  });
});

describe('anular un reintegro', () => {
  it('uno por pagar dice que no se movió dinero', () => {
    expect(avisoAlAnularReintegro('por_pagar')).toContain('páguelo');
    expect(exitoAlAnularReintegro('por_pagar')).toContain('no se movió dinero');
    expect(exitoAlAnularReintegro('vigente')).toContain('volvió a bajar');
  });
});

describe('reintegrar un embargo', () => {
  const embargo = () => descuento({ clase: 'embargo_comun' });
  const resumen = { porReintegrar: '0.00', autorizadoPorUsted: false, pendientes: [], retenidoPorOtraOrden: false };

  it('el máximo es el que dice el servidor y, sin nada, explica por qué', () => {
    const autorizado = reintegroDeEmbargo(embargo(), { ...resumen, porReintegrar: '40.00' });
    expect(maximoAReintegrar(autorizado.descuento)).toBe(40);
    expect(autorizado.avisoDeEmbargo).toBeNull();
    const sinNada = reintegroDeEmbargo(embargo(), resumen);
    expect(sinNada.avisoDeEmbargo).toContain('otra persona');
    const mio = reintegroDeEmbargo(embargo(), { ...resumen, autorizadoPorUsted: true });
    expect(mio.avisoDeEmbargo).toContain('Usted autorizó');
  });

  it('recién registrada la devolución dice que ya quedó, no que falta autorizarla', () => {
    const registrada = reintegroDeEmbargo(embargo(), resumen, true);
    expect(registrada.avisoDeEmbargo).toContain('ya se registró');
    expect(registrada.avisoDeEmbargo).not.toContain('No hay ninguna');
    const pedida = reintegroDeEmbargo(embargo(), { ...resumen, autorizadoPorUsted: true }, true);
    expect(pedida.avisoDeEmbargo).toContain('Usted autorizó');
  });

  it('dos órdenes sobre el mismo dinero: explica la salida y no manda a registrar otra resolución', () => {
    const frenado = reintegroDeEmbargo(embargo(), { ...resumen, retenidoPorOtraOrden: true });
    expect(frenado.avisoDeEmbargo).toContain('Pida instrucciones al juzgado');
  });
});
