import { describe, expect, it } from 'vitest';
import { CondonacionDeAnticipoPendiente, HechoIncompleto } from '../errores-de-hechos.js';
import { ReglaDeAnticipoDePlanillaAnulado, ReglaDeAnticipoDePlanillaPagado } from './planilla-anticipos.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const anticipo = {
  empresaId: 'e',
  descuentoId: 'd-1',
  trabajadorId: 't-1',
  terceroId: 'ter-1',
  fecha: '2026-12-01',
  forma: 'transferencia',
  movimientoId: 'm-1',
  cuentaBancariaId: 'banco-1',
  montoCentavos: 40_000,
};

const pagar = (cambios: object) =>
  new ReglaDeAnticipoDePlanillaPagado().planear(evento('planilla.anticipo_pagado', { ...anticipo, ...cambios }));

const anular = (cambios: object) =>
  new ReglaDeAnticipoDePlanillaAnulado().planear(
    evento('planilla.anticipo_anulado', {
      ...anticipo,
      fechaDeAnulacion: '2026-12-05',
      tipo: 'reversion',
      saldoCondonadoCentavos: 0,
      ...cambios,
    }),
  );

describe('anticipos de salario (§9.3)', () => {
  it('entregarlo por Bancos debita la cuenta por cobrar del trabajador y acredita el banco', () => {
    const plan = pagar({});

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuentas_por_cobrar_a_empleados', terceroId: 'ter-1', debe: 40_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', haber: 40_000 },
    ]);
  });

  it('sin banco acredita la caja general de planilla, y sin cuenta del banco queda incompleto', () => {
    expect(
      lineasDe(pagar({ forma: 'efectivo_sin_banco', movimientoId: null, cuentaBancariaId: null }))[1],
    ).toMatchObject({ rol: 'caja_general_de_planilla', haber: 40_000 });
    expect(() => pagar({ cuentaBancariaId: null })).toThrow(HechoIncompleto);
  });

  it('un anticipo en cero no deja partida', () => {
    expect(pagar({ montoCentavos: 0 }).tipo).toBe('sin_partida');
  });

  it('revertirlo deshace solo su partida con la fecha de la anulación', () => {
    const plan = anular({});

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: '2026-12-05',
        origen: { modulo: 'planilla.anticipos', documentoId: 'd-1' },
        cancelacion: { forma: 'reversar' },
      },
    });
  });

  it('condonarlo queda pendiente visible, sin ignorarse ni mover la cuenta por cobrar, y sin el monto', () => {
    let error: unknown;
    try {
      anular({ tipo: 'condonacion', saldoCondonadoCentavos: 25_000 });
    } catch (causa) {
      error = causa;
    }

    expect(error).toBeInstanceOf(CondonacionDeAnticipoPendiente);
    const { message } = error as Error;
    expect(message).toContain('Condonación de anticipo pendiente de tratamiento');
    expect(message).toContain('ter-1');
    expect(message).toContain('2026-12-05');
    expect(message).not.toContain('250');
  });
});

describe('anular por error un anticipo que pudo recoger la apertura (§37.25, 5)', () => {
  const porError = (dineroDeLaCaja: string) => {
    const plan = anular({ forma: 'efectivo_sin_banco', dineroDeLaCaja, nombreDelTrabajador: 'Ana López' });
    return (plan.tipo === 'cancelacion' && plan.cancelacion.siLoRecogioLaApertura) || null;
  };

  it('sin respuesta sobre la caja (devuelto por Bancos) no cambia nada', () => {
    expect(anular({})).not.toHaveProperty('cancelacion.siLoRecogioLaApertura');
  });

  it('a otra persona: Debe caja / Haber por cobrar al anterior, con la fecha de la corrección', () => {
    const regla = porError('a_otra_persona')!;

    expect(regla.alta).toEqual({ evento: 'planilla.anticipo_pagado', llave: 'descuentoId', valor: 'd-1' });
    expect(regla.salida).toMatchObject({
      partida: {
        fechaDelHecho: '2026-12-05',
        lineas: [
          { rol: 'caja_general_de_planilla', debe: 40_000 },
          { rol: 'cuentas_por_cobrar_a_empleados', terceroId: 'ter-1', haber: 40_000 },
        ],
      },
    });
  });

  it('no salió: queda para el contador, con su código y el nombre', () => {
    const { salida } = porError('no_salio')!;
    const pendiente = 'porRevisar' in salida ? salida.porRevisar() : null;

    expect(pendiente?.codigo).toBe('anticipo_anterior_al_inicio_por_revisar');
    expect(pendiente?.message).toContain('El anticipo de Ana López es anterior al inicio de la contabilidad.');
  });
});

describe('las tres glosas de la reversa (§37.29, 10)', () => {
  it.each([
    [undefined, 'Anticipo de salario anulado: se anuló su movimiento en Bancos'],
    ['no_salio', 'Anticipo de salario registrado por error: el dinero no salió de la caja'],
    ['a_otra_persona', 'Anticipo de salario registrado por error: el dinero lo recibió otra persona'],
  ])('con la respuesta %s sobre la caja', (dineroDeLaCaja, motivo) => {
    const plan = anular({ dineroDeLaCaja, nombreDelTrabajador: 'Ana López' });

    expect(plan).toMatchObject({ tipo: 'cancelacion', cancelacion: { motivo } });
  });
});
