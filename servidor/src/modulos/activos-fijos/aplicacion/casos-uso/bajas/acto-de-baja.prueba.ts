/** Los totales del acto que imprime el acta cuando se vende un activo con sus componentes. */
import { beforeEach, describe, expect, it } from 'vitest';
import { armarBajas, solicitudDeVenta, type EscenarioDeBajas } from '../../../pruebas/escenario-de-bajas.soporte.js';

let e: EscenarioDeBajas;

beforeEach(() => {
  e = armarBajas();
});

describe('el acto de una venta con componentes', () => {
  it('suma el precio, el IVA y el resultado de todos los activos con libros, no solo del principal', async () => {
    const principal = await e.activoEnUso({ monto: '75000.00' });
    const clase = await e.claseDe('maquinaria_y_vehiculos', '20.00');
    const hijo = await e.activoConCosto(clase, '25000.00', { activoPadreId: principal.id.valor });
    await e.poner(hijo);

    const venta = await e.vender(solicitudDeVenta(principal));

    expect(venta.precio).toBe('75000.00');
    expect(venta.acto).toMatchObject({
      causa: 'venta',
      cantidadDeActivos: 2,
      precio: '100000.00',
      iva: '12000.00',
      costo: '100000.00',
    });
    const total = [...e.bajas.registros.values()].reduce(
      (suma, baja) => suma + (baja.instantanea().resultadoContableCentavos ?? 0),
      0,
    );
    expect(venta.acto.resultadoContable).toBe((total / 100).toFixed(2));
  });

  it('la baja «otra» de un componente de control sigue siendo, para el acta, la venta del acto', async () => {
    const principal = await e.activoEnUso({ monto: '75000.00' });
    const clase = await e.claseDe('herramientas', '25.00');
    const taladro = await e.activoConCosto(clase, '800.00', {
      tipoDeRegistro: 'bien_de_control',
      activoPadreId: principal.id.valor,
    });

    await e.vender(solicitudDeVenta(principal));
    const delTaladro = [...e.bajas.registros.values()].find((b) => b.instantanea().activoId === taladro.id.valor)!;
    const dto = await e.bajas.obtener(delTaladro.instantanea().id.valor);

    expect(dto.causa).toBe('otra');
    expect(dto.acto).toMatchObject({ causa: 'venta', precio: '100000.00', comprador: 'Transportes del Norte, S. A.' });
  });

  it('un activo solo tiene un acto de un activo con sus propias cifras', async () => {
    const principal = await e.activoEnUso({ monto: '75000.00' });

    const venta = await e.vender(solicitudDeVenta(principal));

    expect(venta.acto).toMatchObject({ cantidadDeActivos: 1, precio: venta.precio, costo: venta.costo });
  });
});
