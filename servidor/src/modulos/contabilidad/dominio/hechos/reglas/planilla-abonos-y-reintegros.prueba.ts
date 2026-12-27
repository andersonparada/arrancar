import { describe, expect, it } from 'vitest';
import { CondonacionDeAnticipoPendiente, HechoIncompleto } from '../errores-de-hechos.js';
import { ReglaDeAbonoDePlanillaAnulado, ReglaDeAbonoDePlanillaRegistrado } from './planilla-abonos.js';
import { ReglaDeCondonacionDePlanillaRegistrada } from './planilla-condonaciones.js';
import { ReglaDeReintegroDePlanillaAnulado, ReglaDeReintegroDePlanillaRegistrado } from './planilla-reintegros.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const base = {
  empresaId: 'e',
  descuentoId: 'd-1',
  movimientoDeDescuentoId: 'a-1',
  clase: 'anticipo',
  subtipo: null,
  terceroId: 'ter-1',
  fecha: '2026-12-01',
  movimientoId: null,
  cuentaBancariaId: null,
  montoCentavos: 20_000,
};

const abonar = (cambios: object) =>
  new ReglaDeAbonoDePlanillaRegistrado().planear(
    evento('planilla.abono_registrado', { ...base, forma: 'efectivo', ...cambios }),
  );
const reintegrar = (cambios: object) =>
  new ReglaDeReintegroDePlanillaRegistrado().planear(
    evento('planilla.reintegro_registrado', {
      ...base,
      forma: 'transferencia',
      cuentaBancariaId: 'banco-1',
      movimientoId: 'm-1',
      beneficiarioTerceroId: null,
      reserva: null,
      ...cambios,
    }),
  );

describe('abonos de un trabajador (decisión 12)', () => {
  it('en efectivo sin Bancos debita la caja general y acredita el rol de origen con el tercero', () => {
    const plan = abonar({});

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'caja_general_de_planilla', debe: 20_000 },
      { rol: 'cuentas_por_cobrar_a_empleados', terceroId: 'ter-1', haber: 20_000 },
    ]);
    expect(plan).toMatchObject({ partida: { fechaDelHecho: '2026-12-01' } });
  });

  it('por depósito debita la cuenta del banco, y sin la cuenta queda incompleto', () => {
    const plan = abonar({ forma: 'deposito', movimientoId: 'm-1', cuentaBancariaId: 'banco-1' });

    expect(lineasDe(plan)[0]).toMatchObject({ rol: 'cuenta_bancaria', llave: 'banco-1', debe: 20_000 });
    expect(() => abonar({ forma: 'deposito' })).toThrow(HechoIncompleto);
  });

  it('la deuda con el patrono se abona al rol de préstamos y deudas, con el de anticipos como alternativa', () => {
    const lineas = lineasDe(abonar({ clase: 'deuda_con_el_patrono', subtipo: 'prestamo' }));

    expect(lineas[1]).toMatchObject({
      rol: 'prestamos_y_deudas_de_empleados',
      terceroId: 'ter-1',
      alternativa: { rol: 'cuentas_por_cobrar_a_empleados' },
    });
  });

  it('anularlo reversa su partida con la fecha de la anulación y no toca la original', () => {
    const plan = new ReglaDeAbonoDePlanillaAnulado().planear(
      evento('planilla.abono_anulado', { ...base, forma: 'efectivo', fechaDeAnulacion: '2026-12-09' }),
    );

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: '2026-12-09',
        origen: { modulo: 'planilla.abonos', documentoId: 'a-1' },
        cancelacion: { forma: 'reversar' },
      },
    });
  });
});

describe('reintegros de un descuento (E2)', () => {
  it('con la planilla no hace partida al registrarse: sale en la planilla aprobada', () => {
    expect(reintegrar({ forma: 'en_planilla', cuentaBancariaId: null, movimientoId: null }).tipo).toBe('sin_partida');
  });

  it('por Bancos carga el rol de origen y acredita el banco, nunca el gasto ni el costo', () => {
    const plan = reintegrar({});

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuentas_por_cobrar_a_empleados', terceroId: 'ter-1', debe: 20_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', haber: 20_000 },
    ]);
    expect(lineasDe(plan).some(({ rol }) => rol.startsWith('planilla_') || rol.includes('mano_de_obra'))).toBe(false);
  });

  it('el reintegro de un embargo carga las retenciones con el beneficiario y la reserva de P-14', () => {
    const reserva = { permiso: 'planilla.embargos.ver', referencia: 'EMB-1' };
    const plan = reintegrar({ clase: 'embargo_comun', beneficiarioTerceroId: 'juz-1', reserva });

    expect(lineasDe(plan)[0]).toMatchObject({
      rol: 'retenciones_a_terceros_por_pagar',
      terceroId: 'juz-1',
      reserva,
      descripcion: 'Retención judicial',
      debe: 20_000,
    });
  });

  it('anularlo por Bancos reversa; con la planilla sin tomar no hay partida', () => {
    const anular = (cambios: object) =>
      new ReglaDeReintegroDePlanillaAnulado().planear(
        evento('planilla.reintegro_anulado', {
          ...base,
          forma: 'transferencia',
          fechaDeAnulacion: '2026-12-09',
          ...cambios,
        }),
      );

    expect(anular({})).toMatchObject({ tipo: 'cancelacion', cancelacion: { cancelacion: { forma: 'reversar' } } });
    expect(anular({ forma: 'en_planilla' }).tipo).toBe('sin_partida');
  });
});

describe('condonaciones (A1)', () => {
  const condonar = (tratamiento: string) =>
    new ReglaDeCondonacionDePlanillaRegistrada().planear(
      evento('planilla.condonacion_registrada', {
        empresaId: 'e',
        descuentoId: 'd-1',
        condonacionId: 'c-1',
        clase: 'anticipo',
        subtipo: null,
        terceroId: 'ter-1',
        fecha: '2026-12-05',
        montoCentavos: 25_000,
        tratamiento,
        origen: 'terminar',
      }),
    );

  it('con ingreso afecto no hace partida: sale de la planilla aprobada', () => {
    expect(condonar('ingreso_afecto_en_planilla').tipo).toBe('sin_partida');
  });

  it('solo avisar queda como pendiente visible, sin el monto', () => {
    expect(() => condonar('solo_avisar')).toThrow(CondonacionDeAnticipoPendiente);
  });
});

describe('lo retenido devuelto en efectivo (PL-EMB-2b)', () => {
  it('acredita la caja general de planilla, sin pedir cuenta del banco', () => {
    const plan = reintegrar({ forma: 'efectivo', cuentaBancariaId: null, movimientoId: null });

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)[1]).toMatchObject({ rol: 'caja_general_de_planilla', haber: 20_000 });
  });
});
