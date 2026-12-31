import { describe, expect, it } from 'vitest';
import { exigirQueNadaCambie } from './factura-rechazada-sin-certificador.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conFactura, prepararConFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';

const entorno = usarEntornoApi();

describe('la empresa que factura por el portal con Factura electrónica encendida', () => {
  it('sigue registrando sus ventas igual, y con ventas ya no puede volverse de práctica', async () => {
    const e = await prepararConFactura(entorno, 'PortalConFel', ['facturacion-fel']);

    const venta = await e.cuenta.propietario.post(REGISTRAR_CON_FACTURA, conFactura(e));
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const marca = await entorno.soporte.put('/api/facturacion-fel/emisor/practica', { esDePractica: true });

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(venta.cuerpo.facturaElectronica ?? null).toBeNull();
    await exigirQueNadaCambie(e, venta.cuerpo);
    expect(marca.estado).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(marca.cuerpo)).toContain('ventas');
  });
});
