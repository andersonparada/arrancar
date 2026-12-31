import { describe, expect, it } from 'vitest';
import { destinatariosDe } from './destinatarios.js';
import { loUltimoDeCadaCosa } from './pedidos-anteriores.js';
import { marcaDelPapel, nombreDelPdf, textoDeLaOrden, type OrdenPorEscribir } from './texto-de-la-orden.js';

const orden: OrdenPorEscribir = {
  numero: 12,
  anioDeNumero: 2027,
  estado: 'vigente',
  version: 1,
  proveedorNombre: 'Agro Sur',
  fechaEsperada: '2027-03-05',
  moneda: 'GTQ',
  totalConIva: '11200.00',
  condiciones: 'Puesto en la finca',
  observaciones: null,
  lineas: [{ descripcion: 'Urea', cantidad: '40.0000', unidadNombre: 'Quintal', precioUnitario: '280.000000' }],
};

describe('el mensaje de una orden', () => {
  it('dice qué se pide, cuánto, a cómo, el total y para cuándo', () => {
    expect(textoDeLaOrden('Finca El Roble', orden).split('\n')).toEqual([
      'Orden de compra 12-2027 de Finca El Roble',
      'Para: Agro Sur',
      '- 40 Quintal de Urea (Q280.00 c/u)',
      'Total: Q11,200.00',
      'Lo esperamos el 05/03/2027.',
      'Puesto en la finca',
    ]);
  });

  it('sin precios no dice ningún monto y avisa que reemplaza la anterior', () => {
    const sinPrecios = {
      ...orden,
      version: 2,
      totalConIva: null,
      lineas: [{ descripcion: 'Cal', cantidad: '1500', unidadNombre: null, precioUnitario: null }],
    };

    const texto = textoDeLaOrden('Finca', sinPrecios);

    expect(texto).toContain('Versión 2: reemplaza la anterior.');
    expect(texto).toContain('- 1,500 × Cal');
    expect(texto).not.toContain('por confirmar');
    expect(texto).not.toContain('Q');
  });

  it('lo calculado por el comprador no sale: la línea sin precio queda por confirmar y sin total', () => {
    const estimada = {
      ...orden,
      totalConIva: '12000.00',
      lineas: [{ descripcion: 'Urea', cantidad: '40', unidadNombre: 'Quintal', precioUnitario: null }],
    };

    const texto = textoDeLaOrden('Finca', estimada);

    expect(texto).toContain('- 40 Quintal de Urea (precio por confirmar)');
    expect(texto).not.toContain('12,000');
    expect(texto).not.toContain('Total');
  });

  it('con una línea pactada y otra sin precio no hay total', () => {
    const flete = { descripcion: 'Flete', cantidad: '1', unidadNombre: null, precioUnitario: null };

    const texto = textoDeLaOrden('Finca', { ...orden, lineas: [...orden.lineas, flete] });

    expect(texto).toContain('- 40 Quintal de Urea (Q280.00 c/u)');
    expect(texto).toContain('- 1 × Flete (precio por confirmar)');
    expect(texto).not.toContain('Total');
  });

  it('un precio sin IVA lo dice; el exento no', () => {
    const sinIva = { ...orden.lineas[0]!, precioConIva: false };

    expect(textoDeLaOrden('Finca', { ...orden, lineas: [sinIva] })).toContain('(Q280.00 c/u más IVA)');
    expect(textoDeLaOrden('Finca', { ...orden, lineas: [{ ...sinIva, exento: true }] })).not.toContain('IVA');
  });

  it('solo lo vigente sale en limpio y el PDF se nombra con su número', () => {
    expect([marcaDelPapel('borrador'), marcaDelPapel('vigente'), marcaDelPapel('anulada')]).toEqual([
      'SIN AUTORIZAR',
      null,
      'ANULADA',
    ]);
    expect(nombreDelPdf(orden)).toBe('orden-de-compra-12-2027.pdf');
  });
});

describe('a quién se le puede enviar y lo pedido antes', () => {
  it('ofrece solo los correos registrados', () => {
    const contactos = [
      { id: 'c1', nombre: 'Ana', correo: 'ana@agro.gt' },
      { id: 'c2', nombre: 'Luis', correo: null },
    ];

    const posibles = destinatariosDe({ terceroId: 't', nombre: 'Agro', correo: null, contactos });

    expect(posibles.map((p) => p.origenId)).toEqual(['c1']);
  });

  it('de cada cosa deja solo lo último que se pidió', () => {
    const urea = { descripcion: 'Urea', articuloId: 'a', unidadId: 'qq' };
    const lista = [urea, { ...urea }, { descripcion: ' Flete ', articuloId: null, unidadId: null }];

    expect(loUltimoDeCadaCosa([...lista, { descripcion: 'flete', articuloId: null, unidadId: null }])).toHaveLength(2);
  });
});
