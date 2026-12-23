import { describe, expect, it } from 'vitest';
import { conClaseDeCosto, conProcedencia, type CostoConProcedencia } from './procedencia-de-costo';

const costo = (cambios: Partial<CostoConProcedencia> = {}): CostoConProcedencia => ({
  claseDeCosto: 'adquisicion',
  contrapartida: null,
  aplicaAlLibroFiscal: true,
  motivoFueraDelLibroFiscal: '',
  ...cambios,
});

describe('la procedencia de un costo manual', () => {
  it('sigue a la clase de costo', () => {
    expect(conClaseDeCosto(costo(), 'importacion', true).contrapartida).toBe('importacion');
    expect(conClaseDeCosto(costo(), 'construccion', true).contrapartida).toBe('planilla_de_obra');
    expect(conClaseDeCosto(costo(), 'flete', true).contrapartida).toBeNull();
  });

  it('se quita al pasar a una clase que no propone', () => {
    const importado = conClaseDeCosto(costo(), 'importacion', true);
    expect(conClaseDeCosto(importado, 'honorarios', true).contrapartida).toBeNull();
  });

  it('respeta la que se eligió a mano', () => {
    const aportado = costo({ contrapartida: 'aporte' });
    expect(conClaseDeCosto(aportado, 'importacion', true).contrapartida).toBe('aporte');
  });

  it('no propone nada si la empresa obliga a elegir', () => {
    expect(conClaseDeCosto(costo(), 'importacion', false).contrapartida).toBeNull();
  });

  it('propone dejar fuera del libro fiscal lo que no tiene factura y lo devuelve al cambiar', () => {
    const sinFactura = conProcedencia(costo(), 'compra_sin_factura');
    expect(sinFactura).toMatchObject({ aplicaAlLibroFiscal: false, motivoFueraDelLibroFiscal: 'Sin factura' });
    expect(conProcedencia(sinFactura, 'aporte')).toMatchObject({
      aplicaAlLibroFiscal: true,
      motivoFueraDelLibroFiscal: '',
    });
    expect(conProcedencia(costo(), 'desmantelamiento').motivoFueraDelLibroFiscal).toBe('Es una estimación');
  });

  it('no toca un motivo que escribió el usuario', () => {
    const propio = costo({ aplicaAlLibroFiscal: false, motivoFueraDelLibroFiscal: 'No hay papeles' });
    expect(conProcedencia(propio, 'aporte').motivoFueraDelLibroFiscal).toBe('No hay papeles');
  });
});
