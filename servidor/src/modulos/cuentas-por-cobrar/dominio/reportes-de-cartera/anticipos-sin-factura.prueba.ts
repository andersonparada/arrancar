import { describe, expect, it } from 'vitest';
import { armarAnticiposSinFactura, type AnticipoDeServicio } from './anticipos-sin-factura.js';
import { describirFiltros, filtroDeClase } from './filtros-del-reporte.js';

const anticipo = (cambios: Partial<AnticipoDeServicio> = {}): AnticipoDeServicio => ({
  ...{ id: 'r1', clienteId: 'c1', clienteNombre: 'Ana', nit: null, recibo: 'RC-1', clase: 'formal' },
  ...{ fechaDelCobro: '2026-01-05', contrato: null, fechaPactada: '2026-02-01', montoCentavos: 100000 },
  ...{ facturadoCentavos: 0, conControlCentavos: 40000, devueltoCentavos: 0, reciboDeAnticipo: null },
  ...cambios,
});

const opciones = { hoy: '2026-03-01', inscrita: true, incluirSinVencer: false };

describe('anticipos con servicio vencido sin factura', () => {
  it('en una empresa inscrita, lo aplicado a un comprobante de control no lo saca de la lista', () => {
    const reporte = armarAnticiposSinFactura([anticipo()], opciones);
    expect(reporte.titulo).toBe('Anticipos con servicio vencido sin factura');
    expect(reporte.filas[0]).toMatchObject({ sinFacturaCentavos: 100000, conControlCentavos: 40000, diasPasados: 28 });
    const regularizado = anticipo({ facturadoCentavos: 40000, conControlCentavos: 0 });
    expect(armarAnticiposSinFactura([regularizado], opciones).totalCentavos).toBe(60000);
  });

  it('en una no inscrita son anticipos por liquidar, sin citar ley, y el comprobante sí resta', () => {
    const reporte = armarAnticiposSinFactura([anticipo()], { ...opciones, inscrita: false });
    expect(reporte.titulo).toBe('Anticipos por liquidar');
    expect(reporte.ayuda).not.toContain('Ley');
    expect(reporte.totalCentavos).toBe(60000);
  });

  it('los que no llegan a su fecha se cuentan aparte, salvo que se pidan; los liquidados no salen', () => {
    const todos = [
      anticipo(),
      anticipo({ id: 'r2', fechaPactada: '2026-03-01' }),
      anticipo({ id: 'r3', facturadoCentavos: 100000 }),
    ];
    const sin = armarAnticiposSinFactura(todos, opciones);
    expect(sin.filas).toHaveLength(1);
    expect(sin.porLlegar).toEqual({ anticipos: 1, montoCentavos: 100000 });
    const con = armarAnticiposSinFactura(todos, { ...opciones, incluirSinVencer: true });
    expect(con.filas.map((f) => f.diasPasados)).toEqual([28, null]);
    expect(con.porLlegar).toBeNull();
  });
});

describe('línea de filtros', () => {
  it('nombra cada filtro y aclara lo que incluye «Solo formales»', () => {
    const linea = describirFiltros([['Cliente', 'todos'], filtroDeClase('formal'), null, 'Incluye anulados']);
    expect(linea).toBe('Cliente: todos · Clase: solo formales (incluye saldos iniciales) · Incluye anulados');
  });
});
