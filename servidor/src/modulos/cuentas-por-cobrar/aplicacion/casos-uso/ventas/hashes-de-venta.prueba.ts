import { describe, expect, it } from 'vitest';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';
import { hashDeAutorizacionDeVenta, hashDelContenido } from '../../apoyo/ventas/hashes-de-venta.js';

const solicitud = (cambios: Partial<SolicitudDeVenta> = {}): SolicitudDeVenta => ({
  cajaId: 'caja',
  formaId: 'forma',
  claveDeIdempotencia: 'clave',
  clienteId: null,
  lineas: [{ productoId: 'p', cantidad: '1', descuento: null }],
  pagos: [{ medioId: 'm', monto: '10.00', recibido: null, referencia: null, bancoDelCheque: null }],
  motivoDeControl: null,
  motivoDeControlTexto: null,
  fecha: null,
  motivoDeRetrofecha: null,
  autorizacionDeDescuentoId: null,
  autorizacionDeRetrofechaId: null,
  autorizacionDeCobroDirectoId: null,
  ...cambios,
});

describe('hash del contenido de una venta', () => {
  it('el mismo contenido da el mismo hash, aunque cambien los espacios o las autorizaciones', () => {
    const base = hashDelContenido(solicitud());

    expect(hashDelContenido(solicitud({ motivoDeControlTexto: '  ' }))).toBe(base);
    expect(hashDelContenido(solicitud({ autorizacionDeDescuentoId: 'a' }))).toBe(base);
    expect(hashDelContenido(solicitud({ lineas: [{ productoId: 'p', cantidad: ' 1 ', descuento: null }] }))).toBe(base);
  });

  it('el precio escrito entra solo si viene: las ventas sin él conservan su hash', () => {
    const base = hashDelContenido(solicitud());
    const conPrecio = (precioAlVender: string | null) =>
      hashDelContenido(solicitud({ lineas: [{ productoId: 'p', cantidad: '1', descuento: null, precioAlVender }] }));

    expect(conPrecio(null)).toBe(base);
    expect(conPrecio('12.00')).not.toBe(base);
    expect(conPrecio('12.00')).not.toBe(conPrecio('13.00'));
  });

  it('otro producto, cantidad, pago o descuento da otro hash', () => {
    const base = hashDelContenido(solicitud());

    const otras = [
      solicitud({ lineas: [{ productoId: 'q', cantidad: '1', descuento: null }] }),
      solicitud({ lineas: [{ productoId: 'p', cantidad: '2', descuento: null }] }),
      solicitud({ lineas: [{ productoId: 'p', cantidad: '1', descuento: { tipo: 'monto', valor: '1.00' } }] }),
      solicitud({ pagos: [{ medioId: 'm', monto: '11.00', recibido: null, referencia: null, bancoDelCheque: null }] }),
    ];
    expect(otras.map(hashDelContenido).every((hash) => hash !== base)).toBe(true);
  });
});

describe('hash de la autorización de una venta', () => {
  const operacion = { accion: 'anular_venta', cajaId: 'c', referencia: 'v', montoEnCentavos: 5000 } as const;

  it('liga la autorización a la acción, la caja, la venta y el monto', () => {
    const base = hashDeAutorizacionDeVenta(operacion);

    expect(hashDeAutorizacionDeVenta(operacion)).toBe(base);
    expect(hashDeAutorizacionDeVenta({ ...operacion, accion: 'descuento' })).not.toBe(base);
    expect(hashDeAutorizacionDeVenta({ ...operacion, cajaId: 'd' })).not.toBe(base);
    expect(hashDeAutorizacionDeVenta({ ...operacion, referencia: 'w' })).not.toBe(base);
    expect(hashDeAutorizacionDeVenta({ ...operacion, montoEnCentavos: 5001 })).not.toBe(base);
    expect(hashDeAutorizacionDeVenta({ ...operacion, montoEnCentavos: null })).not.toBe(base);
  });
});
