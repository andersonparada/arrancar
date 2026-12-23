import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PagoDeVenta } from '../servicios/ventas.api';
import { destinoDelPago } from './destino-del-dinero';

const anulacion = { fechaDeAnulacion: '2026-12-22' };
const pago = (cambios: Partial<PagoDeVenta>) =>
  ({ id: 'p', medio: 'Efectivo', monto: '10.00', vigente: false, turno: null, ...cambios }) as PagoDeVenta;
const turno = (numero: number) => ({ numero, anioDeNumero: 2026 });

describe('qué pasó con el dinero de una venta anulada', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('de un turno que seguía abierto, ya no cuenta en él', () => {
    expect(destinoDelPago(pago({ turno: turno(15) }), anulacion)).toBe(
      'Anulado el 22/12/2026: ya no cuenta en el Turno 15/2026',
    );
  });

  it('de un turno cerrado, se devolvió en otro, con referencia si no fue efectivo', () => {
    const devuelto = { fecha: '2026-12-22', turnoId: 't', turno: turno(16), referencia: 'NB-4' };
    expect(destinoDelPago(pago({ vigente: true, turno: turno(15), devuelto }), anulacion)).toBe(
      'Devuelto el 22/12/2026 en el Turno 16/2026, referencia NB-4',
    );
  });

  it('el de un cheque rechazado no se devuelve, aunque siga vigente', () => {
    const rechazado = pago({ medio: 'Cheque', vigente: true, turno: turno(15), chequeRechazado: true });
    expect(destinoDelPago(rechazado, anulacion)).toBe('Cheque rechazado: no se devuelve');
  });

  it('de la venta directa dice quién lo recibió, y no inventa lo que no se guardó', () => {
    const directo = pago({ recibioLaDevolucion: 'Don Chepe', referenciaDeDevolucion: null });
    expect(destinoDelPago(directo, anulacion)).toBe('Devuelto el 22/12/2026 a Don Chepe');
    expect(destinoDelPago(pago({}), anulacion)).toBe('Devuelto el 22/12/2026');
    expect(destinoDelPago(pago({ vigente: true }), anulacion)).toBe('');
  });
});
