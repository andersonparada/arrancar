import { describe, expect, it } from 'vitest';
import { filaDte, propuesta } from './bandeja.soporte';
import { datosDeLaFilaPendiente, insigniasDeLaFila, notaDeLaFila, textoDeLoQueFalta } from './detalles-de-la-fila';

const nombres = { conceptos: new Map([['k1', 'Venta de leche']]), clientes: new Map([['c1', 'Lácteos del Norte']]) };

describe('detalles de la fila', () => {
  it('muestra lo propuesto con los nombres y «Sin elegir» donde falta', () => {
    const datos = datosDeLaFilaPendiente(filaDte(), nombres);
    expect(datos).toContainEqual({ etiqueta: 'Cliente', valor: 'Lácteos del Norte' });
    expect(datos).toContainEqual({ etiqueta: 'Concepto', valor: 'Venta de leche' });
    expect(datos).toContainEqual({ etiqueta: 'Clase', valor: 'Gravada (con IVA)' });
    expect(datos.some(({ etiqueta }) => etiqueta === 'Cartera')).toBe(false);
    const vacia = datosDeLaFilaPendiente(filaDte({ propuesta: propuesta({ conceptoDeIngresoId: null }) }), nombres);
    expect(vacia).toContainEqual({ etiqueta: 'Concepto', valor: 'Sin elegir' });
  });

  it('un NIT sin cliente dice que se creará', () => {
    const fila = filaDte({ propuesta: propuesta({ clienteId: null }) });
    expect(datosDeLaFilaPendiente(fila, nombres)).toContainEqual({ etiqueta: 'Cliente', valor: 'Se creará' });
  });

  it('las insignias avisan anulado, cliente nuevo, bloqueado y registrado', () => {
    const textos = (fila: ReturnType<typeof filaDte>) => insigniasDeLaFila(fila).map(({ texto }) => texto);
    expect(textos(filaDte({ estadoSat: 'anulado' }))).toEqual(['Anulado en la SAT']);
    expect(textos(filaDte({ propuesta: propuesta({ clienteId: null }) }))).toEqual(['Cliente nuevo']);
    expect(textos(filaDte({ estado: 'bloqueado' }))).toEqual(['Bloqueado']);
    expect(textos(filaDte({ estado: 'registrado' }))).toEqual(['Registrado']);
  });

  it('dice lo que falta en una frase', () => {
    expect(textoDeLoQueFalta(filaDte())).toBe('');
    expect(textoDeLoQueFalta(filaDte({ propuesta: propuesta({ conceptoDeIngresoId: null }) }))).toBe(
      'Falta el concepto de ingreso.',
    );
  });

  it('explica el bloqueo y el descarte', () => {
    expect(notaDeLaFila(filaDte({ estado: 'bloqueado', motivoDeBloqueo: 'factura_especial_de_compra' }))).toContain(
      'Libro de compras',
    );
    expect(notaDeLaFila(filaDte({ estado: 'descartado', motivoDeDescarte: 'No es nuestro' }))).toBe(
      'Motivo: No es nuestro',
    );
    expect(notaDeLaFila(filaDte())).toBe('');
  });
});
