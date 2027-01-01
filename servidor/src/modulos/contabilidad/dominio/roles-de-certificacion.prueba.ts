import { describe, expect, it } from 'vitest';
import { moduloDelRol, rolesDeLosModulos } from './roles-de-enlace.js';

const SIN_CERTIFICAR = new Set(['contabilidad', 'cuentas-por-cobrar', 'libro-de-ventas']);
const CERTIFICANDO = new Set([...SIN_CERTIFICAR, 'facturacion-fel']);
const DE_CERTIFICACION = [
  'ventas_por_certificar',
  'clientes_por_facturar',
  'tarjeta_por_liquidar',
  'devoluciones_por_regularizar',
] as const;

describe('las cuentas de lo que se certifica desde la venta', () => {
  it('sin Factura electrónica no se ofrecen: quien factura en el portal no nota nada', () => {
    for (const rol of DE_CERTIFICACION) expect(rolesDeLosModulos(SIN_CERTIFICAR)).not.toContain(rol);
  });

  it('el IVA pendiente también se ofrece sin ella: lo usa la venta sin factura del régimen general', () => {
    expect(moduloDelRol('iva_pendiente_de_documentar', SIN_CERTIFICAR)).toBe('cuentas-por-cobrar');
  });

  it('con Factura electrónica se muestran bajo Ventas y cobros', () => {
    for (const rol of DE_CERTIFICACION) expect(moduloDelRol(rol, CERTIFICANDO)).toBe('cuentas-por-cobrar');
  });
});
