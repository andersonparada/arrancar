import { describe, expect, it } from 'vitest';
import { datosDelDescuento, edicionComoOtroIgual, edicionDe, erroresDeDescuento } from './edicion-de-descuento';
import { nueva, registrado } from './edicion-de-descuento.soporte';

describe('lo que el embargo retiene en el finiquito', () => {
  const orden = {
    clase: 'embargo_alimentos',
    cuota: '300',
    juzgado: 'Juzgado de Familia',
    expediente: '12-2026',
    fechaDeNotificacion: '2026-10-01',
    beneficiarioTerceroId: 'tercero-1',
    oficioNumero: 'O-1',
    oficioFecha: '2026-09-28',
    recibidaPor: 'Ana Pérez, oficina',
    entregaOrdenada: 'al_beneficiario',
    inicioSegunElOficio: 'no_lo_dice',
    traeAtrasos: 'no_los_ordena',
    alcanzaLoRetenido: 'no',
  } as const;

  it('«monto ordenado» exige un monto mayor que cero con hasta dos decimales', () => {
    const base = nueva({ ...orden, enLaLiquidacion: 'monto_ordenado' });
    expect(erroresDeDescuento(base).montoEnLaLiquidacion).toContain('monto');
    expect(erroresDeDescuento({ ...base, montoEnLaLiquidacion: '0' }).montoEnLaLiquidacion).toBeDefined();
    expect(erroresDeDescuento({ ...base, montoEnLaLiquidacion: '10.555' }).montoEnLaLiquidacion).toBeDefined();
    expect(erroresDeDescuento({ ...base, montoEnLaLiquidacion: '1500.50' })).toEqual({});
  });

  it('«lo que falta del mes» solo se acepta con tope por mes', () => {
    const conCuota = nueva({ ...orden, enLaLiquidacion: 'lo_que_falta_del_mes' });
    expect(erroresDeDescuento(conCuota).enLaLiquidacion).toContain('tope por mes');
    expect(erroresDeDescuento({ ...conCuota, forma: 'monto_mensual' })).toEqual({});
  });

  it('manda el monto solo con «monto ordenado» y la indemnización solo en alimentos que alcanzan el finiquito', () => {
    const conMonto = datosDelDescuento(
      nueva({
        ...orden,
        enLaLiquidacion: 'monto_ordenado',
        montoEnLaLiquidacion: '1500.50',
        alcanzaIndemnizacion: true,
      }),
    );
    expect(conMonto).toMatchObject({ montoEnLaLiquidacion: '1500.50', alcanzaIndemnizacion: true });
    const alLimite = datosDelDescuento(
      nueva({ ...orden, enLaLiquidacion: 'hasta_el_limite', montoEnLaLiquidacion: '99', alcanzaIndemnizacion: true }),
    );
    expect(alLimite).toMatchObject({
      enLaLiquidacion: 'hasta_el_limite',
      montoEnLaLiquidacion: null,
      alcanzaIndemnizacion: true,
    });
    const noAlcanza = datosDelDescuento(nueva({ ...orden, enLaLiquidacion: 'no_alcanza', alcanzaIndemnizacion: true }));
    expect(noAlcanza.alcanzaIndemnizacion).toBe(false);
    const comun = datosDelDescuento(
      nueva({ ...orden, clase: 'embargo_comun', enLaLiquidacion: 'hasta_el_limite', alcanzaIndemnizacion: true }),
    );
    expect(comun.alcanzaIndemnizacion).toBe(false);
  });

  it('un descuento que no es embargo no manda nada de esto', () => {
    const datos = datosDelDescuento(
      nueva({ clase: 'anticipo', cuota: '100', enLaLiquidacion: 'hasta_el_limite', alcanzaIndemnizacion: true }),
    );
    expect(datos).toMatchObject({ enLaLiquidacion: null, montoEnLaLiquidacion: null, alcanzaIndemnizacion: false });
  });

  it('corregir y «registrar otro igual» conservan la medida registrada', () => {
    const registrada = registrado({
      clase: 'embargo_alimentos',
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '800.00',
      alcanzaIndemnizacion: true,
    });
    expect(edicionDe(registrada, 'Ana')).toMatchObject({
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '800.00',
      alcanzaIndemnizacion: true,
    });
    const otro = edicionComoOtroIgual(registrada, { nombre: 'Ana', fecha: '2026-12-15' });
    expect(otro.enLaLiquidacion).toBe('monto_ordenado');
  });
});
