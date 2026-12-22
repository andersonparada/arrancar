import { aumentoDeLaDeuda, montoTotalBaja } from './cambios-del-monto';
import { formasDeLaClase } from './campos-de-la-clase';
import { describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import {
  camposDeLaClase,
  datosDelDescuento,
  datosParaCorregir,
  edicionComoOtroIgual,
  edicionDe,
  edicionNueva,
  erroresDeDescuento,
  type EdicionDeDescuento,
} from './edicion-de-descuento';

const nueva = (cambios: Partial<EdicionDeDescuento> = {}): EdicionDeDescuento => ({
  ...edicionNueva({ trabajadorId: 'ana', fecha: '2026-12-15' }),
  ...cambios,
});

const registrado = (cambios: Partial<Descuento> = {}): Descuento => ({
  id: 'd1',
  trabajadorId: 'ana',
  conceptoId: 'c1',
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '100.00',
  porcentaje: null,
  montoTotal: '500.00',
  descontado: '100.00',
  saldo: '400.00',
  fechaDeInicio: '2026-11-01',
  juzgado: null,
  expediente: null,
  fechaDeNotificacion: null,
  beneficiarioTerceroId: null,
  autorizacionEscrita: false,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  subtipoDeDeuda: null,
  constanciaTipo: null,
  constanciaNumero: null,
  constanciaFecha: null,
  abonado: '0.00',
  reintegrado: null,
  periodosMinimosDelPlan: 5,
  estado: 'vigente',
  motivo: null,
  formaDePago: null,
  fechaDePago: null,
  pagador: null,
  registradoPor: null,
  pagadoPor: null,
  ...cambios,
});

describe('camposDeLaClase', () => {
  it('los embargos piden la orden del juzgado y los voluntarios, la autorización', () => {
    expect(camposDeLaClase('embargo_alimentos')).toMatchObject({ esEmbargo: true, esAlimentos: true });
    expect(camposDeLaClase('embargo_comun')).toMatchObject({ esEmbargo: true, esAlimentos: false });
    expect(camposDeLaClase('cuota_sindical').autorizacion).toBe('obligatoria');
    expect(camposDeLaClase('anticipo').autorizacion).toBe('opcional');
    expect(camposDeLaClase('deuda_con_el_patrono').autorizacion).toBe('no');
    expect(camposDeLaClase('deuda_con_el_patrono').conConstancia).toBe(true);
    expect(camposDeLaClase('embargo_comun').autorizacion).toBe('no');
  });

  it('anticipos y deudas con el patrono siempre llevan monto total', () => {
    expect(camposDeLaClase('anticipo').montoTotalObligatorio).toBe(true);
    expect(camposDeLaClase('deuda_con_el_patrono').montoTotalObligatorio).toBe(true);
    expect(camposDeLaClase('embargo_comun').montoTotalObligatorio).toBe(false);
  });
});

describe('erroresDeDescuento', () => {
  it('pide persona y clase al registrar', () => {
    const errores = erroresDeDescuento({ ...nueva(), trabajadorId: null });
    expect(errores.trabajadorId).toBeDefined();
    expect(errores.clase).toBeDefined();
  });

  it('un anticipo sin monto total dice por qué hace falta', () => {
    const errores = erroresDeDescuento(nueva({ clase: 'anticipo', cuota: '100' }));
    expect(errores.montoTotal).toContain('monto total');
  });

  it('una deuda con el patrono sin monto total tampoco pasa', () => {
    expect(erroresDeDescuento(nueva({ clase: 'deuda_con_el_patrono', cuota: '50' })).montoTotal).toBeDefined();
  });

  it('un embargo pide juzgado, expediente y fecha de notificación', () => {
    const errores = erroresDeDescuento(nueva({ clase: 'embargo_comun', cuota: '100' }));
    expect(Object.keys(errores).sort()).toEqual(['expediente', 'fechaDeNotificacion', 'juzgado']);
  });

  it('un voluntario sin autorización escrita no pasa', () => {
    const errores = erroresDeDescuento(nueva({ clase: 'cuota_sindical', cuota: '20' }));
    expect(errores.autorizacionEscrita).toBeDefined();
    expect(erroresDeDescuento(nueva({ clase: 'cuota_sindical', cuota: '20', autorizacionEscrita: true }))).toEqual({});
  });

  it('el porcentaje va de más de cero a cien y la cuota, con hasta dos decimales', () => {
    const porcentaje = nueva({ clase: 'cuota_sindical', forma: 'porcentaje', autorizacionEscrita: true });
    expect(erroresDeDescuento({ ...porcentaje, porcentaje: '0' }).porcentaje).toBeDefined();
    expect(erroresDeDescuento({ ...porcentaje, porcentaje: '101' }).porcentaje).toBeDefined();
    expect(erroresDeDescuento({ ...porcentaje, porcentaje: '12,5' })).toEqual({});
    const cuota = nueva({ clase: 'cuota_sindical', autorizacionEscrita: true });
    expect(erroresDeDescuento({ ...cuota, cuota: '12.345' }).cuota).toBeDefined();
    expect(erroresDeDescuento({ ...cuota, cuota: '12,50' })).toEqual({});
  });
});

describe('datosDelDescuento', () => {
  it('manda solo lo que usa la clase', () => {
    const datos = datosDelDescuento(
      nueva({
        clase: 'anticipo',
        cuota: '100,00',
        porcentaje: '10',
        juzgado: 'Juzgado 1',
        incluyeBonificacion: true,
        montoTotal: '500',
      }),
    );
    expect(datos).toMatchObject({ cuota: '100.00', porcentaje: null, juzgado: null, incluyeBonificacion: false });
    expect(datos.montoTotal).toBe('500');
  });

  it('un embargo de alimentos lleva la orden y los alimentos atrasados', () => {
    const datos = datosDelDescuento(
      nueva({
        clase: 'embargo_alimentos',
        cuota: '300',
        juzgado: ' Juzgado de Familia ',
        expediente: '12-2026',
        fechaDeNotificacion: '2026-10-01',
        alimentosAtrasadosDesde: '2026-01-01',
      }),
    );
    expect(datos).toMatchObject({
      juzgado: 'Juzgado de Familia',
      expediente: '12-2026',
      alimentosAtrasadosDesde: '2026-01-01',
    });
  });

  it('con porcentaje no manda cuota', () => {
    const datos = datosDelDescuento(
      nueva({ clase: 'cuota_sindical', forma: 'porcentaje', porcentaje: '2', cuota: '5' }),
    );
    expect(datos).toMatchObject({ cuota: null, porcentaje: '2' });
  });
});

describe('edición de uno que ya existe', () => {
  it('corregir trae lo registrado y deja el motivo vacío', () => {
    const edicion = edicionDe(registrado(), 'Ana');
    expect(edicion).toMatchObject({
      id: 'd1',
      trabajadorNombre: 'Ana',
      cuota: '100.00',
      montoTotal: '500.00',
      motivo: '',
    });
  });

  it('el motivo solo viaja si se escribió', () => {
    const edicion = edicionDe(registrado(), 'Ana');
    expect(datosParaCorregir(edicion).motivo).toBeNull();
    expect(datosParaCorregir({ ...edicion, motivo: ' Se pagó parte ' }).motivo).toBe('Se pagó parte');
  });

  it('«otro igual» copia los datos con fecha de hoy y sin id', () => {
    const edicion = edicionComoOtroIgual(registrado({ estado: 'terminado' }), { nombre: 'Ana', fecha: '2026-12-15' });
    expect(edicion).toMatchObject({ id: null, fechaDeInicio: '2026-12-15', clase: 'anticipo', cuota: '100.00' });
  });
});

describe('«registrar otro igual» no hereda el documento (§38)', () => {
  const deuda = registrado({
    clase: 'deuda_con_el_patrono',
    subtipoDeDeuda: 'prestamo',
    constanciaTipo: 'documento_firmado',
    constanciaNumero: 'PAG-12',
    constanciaFecha: '2026-10-01',
  });
  const fecha = { nombre: 'Ana', fecha: '2026-12-15' };

  it('la deuda conserva el subtipo y el tipo de documento y vacía el número y la fecha', () => {
    const edicion = edicionComoOtroIgual({ ...deuda, estado: 'terminado' }, fecha);
    expect(edicion).toMatchObject({
      subtipoDeDeuda: 'prestamo',
      constanciaTipo: 'documento_firmado',
      constanciaNumero: '',
      constanciaFecha: '',
      copiaDeAnulado: false,
    });
    expect(erroresDeDescuento(edicion)).toHaveProperty('constanciaNumero');
  });

  it('si el original está anulado lo recuerda para mostrar la ayuda', () => {
    expect(edicionComoOtroIgual({ ...deuda, estado: 'anulado' }, fecha).copiaDeAnulado).toBe(true);
  });

  it('el embargo conserva el juzgado y el expediente: la orden es la misma', () => {
    const embargo = registrado({
      clase: 'embargo_comun',
      juzgado: 'Juzgado 1',
      expediente: 'E-9',
      estado: 'terminado',
    });
    expect(edicionComoOtroIgual(embargo, fecha)).toMatchObject({ juzgado: 'Juzgado 1', expediente: 'E-9' });
  });

  it('el descuento voluntario vacía la autorización escrita', () => {
    const voluntario = registrado({ clase: 'cuota_sindical', autorizacionEscrita: true, estado: 'terminado' });
    expect(edicionComoOtroIgual(voluntario, fecha).autorizacionEscrita).toBe(false);
  });
});

describe('beneficiario del embargo común', () => {
  it('lo lleva el embargo común, igual que los de alimentos y el préstamo de tercero', () => {
    expect(camposDeLaClase('embargo_comun').tieneBeneficiario).toBe(true);
    expect(camposDeLaClase('embargo_alimentos').tieneBeneficiario).toBe(true);
    expect(camposDeLaClase('anticipo').tieneBeneficiario).toBe(false);
  });

  it.each(['cuota_sindical', 'otro_voluntario', 'prestamo_de_tercero'] as const)(
    '%s también lleva beneficiario, opcional, y se envía y se conserva al corregir',
    (clase) => {
      expect(camposDeLaClase(clase).tieneBeneficiario).toBe(true);
      const edicion = nueva({ clase, cuota: '25', autorizacionEscrita: true, beneficiarioTerceroId: 'tercero-1' });
      expect(datosDelDescuento(edicion).beneficiarioTerceroId).toBe('tercero-1');
      expect(erroresDeDescuento(edicion)).not.toHaveProperty('beneficiarioTerceroId');
    },
  );

  it('se envía y al corregir no se borra', () => {
    const edicion = nueva({
      clase: 'embargo_comun',
      cuota: '100',
      juzgado: 'Juzgado 1',
      beneficiarioTerceroId: 'juzgado-1',
    });
    expect(datosDelDescuento(edicion).beneficiarioTerceroId).toBe('juzgado-1');
    const corregido = edicionDe(registrado({ clase: 'embargo_comun', beneficiarioTerceroId: 'acreedor' }), 'Ana');
    expect(datosParaCorregir(corregido).beneficiarioTerceroId).toBe('acreedor');
  });
});

describe('vale y aumento de deuda', () => {
  const nuevo = () => edicionNueva({ fecha: '2026-12-01' });

  it('el vale no lleva cuota y solo se ofrece en anticipos con los vales activados', () => {
    const vale = { ...nuevo(), trabajadorId: 't', clase: 'anticipo' as const, montoTotal: '50' };
    const edicion = { ...vale, forma: 'vale_del_periodo' as const };
    expect(erroresDeDescuento(edicion)).toEqual({});
    expect(datosDelDescuento(edicion).cuota).toBeNull();
    expect(formasDeLaClase('anticipo', { vales: true, actual: 'cuota' })).toContain('vale_del_periodo');
    expect(formasDeLaClase('anticipo', { vales: false, actual: 'cuota' })).not.toContain('vale_del_periodo');
    expect(formasDeLaClase('embargo_comun', { vales: true, actual: 'cuota' })).not.toContain('vale_del_periodo');
  });

  it('nota si la deuda sube o si el monto total baja', () => {
    const base = { ...nuevo(), id: 'd', clase: 'deuda_con_el_patrono' as const, montoTotalOriginal: '100.00' };
    expect(aumentoDeLaDeuda({ ...base, montoTotal: '150.50' })).toBe(50.5);
    expect(aumentoDeLaDeuda({ ...base, montoTotal: '80' })).toBe(0);
    expect(montoTotalBaja({ ...base, montoTotal: '80' })).toBe(true);
    expect(aumentoDeLaDeuda({ ...base, id: null, montoTotal: '150' })).toBe(0);
  });
});
