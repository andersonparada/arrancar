import { describe, expect, it } from 'vitest';
import { EscenarioDeRecepciones } from '../../pruebas/escenario-de-recepciones.js';
import { EscenarioDeSaldosIniciales } from '../../pruebas/escenario-de-saldos-iniciales.js';
import { ARTICULO, EscenarioDelKardex } from '../../pruebas/escenario-del-kardex.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';

/** Vuelve el artículo de prueba de ese tipo y pone el umbral de Activos fijos (Q500.00 en centavos). */
function prepararUmbral(e: EscenarioDelKardex, tipo: TipoDeInventario = 'repuestos', umbral: number | null = 50_000) {
  const articulo = e.kardex.articulosDelCatalogo.get(ARTICULO)!;
  e.kardex.articulosDelCatalogo.set(ARTICULO, { ...articulo, tipoDeInventario: tipo });
  e.activosFijos.activo = true;
  e.activosFijos.umbral = umbral;
}

describe('aviso del umbral en la entrada manual', () => {
  it('avisa cuando un repuesto cuesta más que el umbral por unidad y sigue guardando', async () => {
    const e = new EscenarioDelKardex();
    prepararUmbral(e);

    const documento = await e.registrarEntrada({ renglones: e.compra('2', '1200.00') });

    expect(documento.numero).toBe(1);
    expect(documento.avisos.some((aviso) => aviso.includes('Q 600.00 por unidad'))).toBe(true);
  });

  it('no avisa con Activos fijos inactivo, sin umbral, bajo el umbral o en otro tipo de inventario', async () => {
    const e = new EscenarioDelKardex();
    prepararUmbral(e);
    e.activosFijos.activo = false;
    const inactivo = await e.registrarEntrada({ renglones: e.compra('2', '1200.00') });
    e.activosFijos.activo = true;
    e.activosFijos.umbral = null;
    const sinUmbral = await e.registrarEntrada({ renglones: e.compra('2', '1200.00') });
    e.activosFijos.umbral = 50_000;
    const bajo = await e.registrarEntrada({ renglones: e.compra('2', '900.00') });
    prepararUmbral(e, 'mercaderia');
    const mercaderia = await e.registrarEntrada({ renglones: e.compra('2', '9000.00') });

    for (const documento of [inactivo, sinUmbral, bajo, mercaderia]) {
      expect(documento.avisos.some((aviso) => aviso.includes('NIIF 17.5'))).toBe(false);
    }
  });
});

describe('aviso del umbral en la recepción', () => {
  it('avisa en el documento de la recepción de un suministro caro', async () => {
    const e = new EscenarioDeRecepciones();
    prepararUmbral(e.base, 'suministros');
    e.factura('l1', 120_000n);

    const [documento] = await e.recibir([e.renglon('l1', '2', '1200.00')]);

    expect(documento!.avisos.some((aviso) => aviso.includes('Q 600.00 por unidad'))).toBe(true);
  });
});

describe('aviso del umbral en el saldo inicial', () => {
  it('avisa al registrar el renglón de un repuesto caro', async () => {
    const e = new EscenarioDeSaldosIniciales();
    e.elegirMetodo('promedio_ponderado');
    prepararUmbral(e);

    const saldo = await e.registrarSaldo('2', '1200.00');
    const barato = await e.registrarSaldo('2', '900.00', { fechaDeCapa: '2026-08-01' });

    expect(saldo.avisos?.some((aviso) => aviso.includes('Q 600.00 por unidad'))).toBe(true);
    expect(barato.avisos).toEqual([]);
  });
});
