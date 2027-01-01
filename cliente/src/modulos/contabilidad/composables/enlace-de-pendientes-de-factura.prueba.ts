import { describe, expect, it } from 'vitest';
import { enlaceDePendientesDeFactura } from './enlace-de-pendientes-de-factura';

const todo = { puede: () => true, moduloActivo: () => true };
const FEBRERO = { ejercicio: 2027, mes: 2 };

describe('enlace del aviso de cierre a las ventas pendientes de factura', () => {
  it('abre el reporte al último día del mes revisado', () => {
    expect(enlaceDePendientesDeFactura('ventas_sin_factura_al_cierre', FEBRERO, todo)?.query).toEqual({
      hasta: '2027-02-28',
    });
    expect(enlaceDePendientesDeFactura('iva_sin_factura_no_coincide', FEBRERO, todo)).not.toBeNull();
  });

  it('no sale en otros avisos, sin los dos permisos ni con Ventas y cobros apagado', () => {
    const codigo = 'ventas_sin_factura_al_cierre';
    const soloVer = { ...todo, puede: (permiso: string) => !permiso.endsWith('ver-control') };

    expect(enlaceDePendientesDeFactura('iva_sin_factura_al_reves', FEBRERO, todo)).toBeNull();
    expect(enlaceDePendientesDeFactura(codigo, FEBRERO, soloVer)).toBeNull();
    expect(enlaceDePendientesDeFactura(codigo, FEBRERO, { ...todo, moduloActivo: () => false })).toBeNull();
  });
});
