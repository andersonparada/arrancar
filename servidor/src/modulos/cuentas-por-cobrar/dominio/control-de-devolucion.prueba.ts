import { describe, expect, it } from 'vitest';
import { exigenciaDeBancos, permisosParaAutorizar, type ControlDeBancos } from './control-de-devolucion.js';

const control = (cambios: Partial<ControlDeBancos> = {}): ControlDeBancos => ({
  ...{ encendida: true, acumula: true, aprobadores: 0 },
  ...cambios,
});
const pago = (cambios: Record<string, string> = {}) => ({
  ...{ fecha: '2026-12-01', hoy: '2026-12-01', beneficiario: 'JOSE  ALVAREZ' },
  nombresDelCliente: ['Distribuidora', 'José Álvarez'],
  ...cambios,
});

describe('otra persona en una devolución por Bancos', () => {
  it('con la aprobación apagada no se pide nunca', () => {
    expect(exigenciaDeBancos(control({ encendida: false, aprobadores: 2 }), pago({ fecha: '2026-01-01' }))).toBeNull();
  });

  it('bajo el nivel, al cliente y con fecha de hoy no se pide', () => {
    expect(exigenciaDeBancos(control(), pago())).toBeNull();
  });

  it('se pide por el nivel, por una fecha pasada o por ir a nombre de otro', () => {
    expect(exigenciaDeBancos(control({ aprobadores: 1 }), pago())).toEqual({ soloAprobador: false });
    expect(exigenciaDeBancos(control(), pago({ fecha: '2026-11-30' }))).toEqual({ soloAprobador: false });
    expect(exigenciaDeBancos(control(), pago({ beneficiario: 'Otro' }))).toEqual({ soloAprobador: true });
    expect(exigenciaDeBancos(control({ aprobadores: 2 }), pago())).toEqual({ soloAprobador: true });
  });

  it('sin sumar, la fecha y el nombre no fuerzan la petición', () => {
    expect(
      exigenciaDeBancos(control({ acumula: false }), pago({ fecha: '2026-01-01', beneficiario: 'Otro' })),
    ).toBeNull();
  });

  it('con un cobro directo, quien autoriza necesita además el permiso de devolver', () => {
    expect(permisosParaAutorizar({ soloAprobador: true }, true)).toEqual([
      ['bancos.solicitudes.aprobar'],
      ['cuentas-por-cobrar.devoluciones.crear'],
    ]);
    expect(permisosParaAutorizar(null, false)).toEqual([]);
  });
});
