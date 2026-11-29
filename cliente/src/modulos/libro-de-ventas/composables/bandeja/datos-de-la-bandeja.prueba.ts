import { describe, expect, it } from 'vitest';
import { filaDte, propuesta } from './bandeja.soporte';
import {
  cantidadDeFiltrosDeLaBandeja,
  clientesNuevos,
  consultaDeLaBandeja,
  enGrupos,
  faltantesDeLaFila,
  filtrosDeLaBandejaVacios,
  resumenDeLaSeleccion,
  tituloDeLaFila,
  valoresDeLaFila,
} from './datos-de-la-bandeja';

const sinPropuesta = { propuesta: null };

describe('consulta de la bandeja', () => {
  it('lo vacío no filtra y la búsqueda se recorta', () => {
    const consulta = consultaDeLaBandeja('pendiente', { ...filtrosDeLaBandejaVacios(), busqueda: '  A-1 ' }, 2);
    expect(consulta).toMatchObject({ estado: 'pendiente', busqueda: 'A-1', pagina: 2, limite: 50 });
    expect(consulta.tipoDte).toBeUndefined();
    expect(consulta.estadoSat).toBeUndefined();
  });

  it('cuenta los filtros puestos', () => {
    expect(cantidadDeFiltrosDeLaBandeja(filtrosDeLaBandejaVacios())).toBe(0);
    expect(
      cantidadDeFiltrosDeLaBandeja({ ...filtrosDeLaBandejaVacios(), desde: '2026-10-01', estadoSat: 'anulado' }),
    ).toBe(2);
  });
});

describe('valores de la fila', () => {
  it('lo completado gana sobre lo propuesto', () => {
    const fila = filaDte({ borrador: { ...filaDte().borrador, conceptoDeIngresoId: 'k9' } });
    expect(valoresDeLaFila(fila).conceptoDeIngresoId).toBe('k9');
    expect(valoresDeLaFila(fila).clienteId).toBe('c1');
  });

  it('con concepto escogido la propuesta ya no cuenta: el tipo es el del concepto, como en el servidor', () => {
    const tipos = new Map([['k9', 'servicio' as const]]);
    const fila = filaDte({ borrador: { ...filaDte().borrador, conceptoDeIngresoId: 'k9' } });
    expect(valoresDeLaFila(fila, tipos).tipoDeLinea).toBe('servicio');
    expect(valoresDeLaFila(fila).tipoDeLinea).toBeNull();
    const conTipo = filaDte({ borrador: { ...fila.borrador, tipoDeLinea: 'bien' } });
    expect(valoresDeLaFila(conTipo, tipos).tipoDeLinea).toBe('bien');
    expect(valoresDeLaFila(filaDte(), tipos).tipoDeLinea).toBe('bien');
  });

  it('sin propuesta ni borrador queda en nulo', () => {
    expect(valoresDeLaFila(filaDte(sinPropuesta))).toMatchObject({ clienteId: null, conceptoDeIngresoId: null });
  });
});

describe('lo que falta para registrar', () => {
  it('una fila con la propuesta completa no falta nada', () => {
    expect(faltantesDeLaFila(filaDte())).toEqual([]);
  });

  it('dice el concepto cuando la propuesta no lo trae, y nunca pide bien o servicio (lo toma del concepto)', () => {
    const fila = filaDte({ propuesta: propuesta({ conceptoDeIngresoId: null, tipoDeLinea: null }) });
    expect(faltantesDeLaFila(fila)).toEqual(['el concepto de ingreso']);
  });

  it('una nota sin factura pide la factura que corrige', () => {
    expect(faltantesDeLaFila(filaDte({ tipoDte: 'NCRE' }))).toEqual(['la factura que corrige']);
    const conFactura = filaDte({ tipoDte: 'NCRE', borrador: { ...filaDte().borrador, documentoAfectadoId: 'd1' } });
    expect(faltantesDeLaFila(conFactura)).toEqual([]);
  });

  it('un CUI sin cliente pide escoger el cliente; un NIT no (se crea)', () => {
    const sinCliente = propuesta({ clienteId: null });
    expect(faltantesDeLaFila(filaDte({ tipoDeIdentificacion: 'cui', propuesta: sinCliente }))).toEqual(['el cliente']);
    expect(faltantesDeLaFila(filaDte({ propuesta: sinCliente }))).toEqual([]);
  });

  it('las filas que no están pendientes no piden nada', () => {
    expect(faltantesDeLaFila(filaDte({ estado: 'registrado', ...sinPropuesta }))).toEqual([]);
  });
});

describe('clientes nuevos', () => {
  const nuevo = (id: string, nit: string, nombre: string) =>
    filaDte({ id, nitReceptor: nit, nombreReceptor: nombre, propuesta: propuesta({ clienteId: null }) });

  it('agrupa por NIT, cuenta las filas y ordena por nombre', () => {
    const filas = [nuevo('a', '2', 'Zeta'), nuevo('b', '1', 'Alfa'), nuevo('c', '2', 'Zeta'), filaDte({ id: 'd' })];
    expect(clientesNuevos(filas)).toEqual([
      { nit: '1', nombre: 'Alfa', filas: 1 },
      { nit: '2', nombre: 'Zeta', filas: 2 },
    ]);
  });

  it('consumidor final y otras identificaciones no crean cliente', () => {
    const cf = filaDte({ tipoDeIdentificacion: 'cf', propuesta: propuesta({ clienteId: null }) });
    expect(clientesNuevos([cf])).toEqual([]);
  });
});

describe('resumen de la selección', () => {
  it('no cuenta los anulados en la SAT y resta las notas de crédito', () => {
    const resumen = resumenDeLaSeleccion([
      filaDte({ id: 'a', total: '112.00', iva: '12.00' }),
      filaDte({ id: 'b', tipoDte: 'NCRE', total: '22.40', iva: '2.40' }),
      filaDte({ id: 'c', estadoSat: 'anulado' }),
    ]);
    expect(resumen).toMatchObject({ cantidad: 2, total: '89.60', iva: '9.60', anuladasEnLaSat: 1, conFaltantes: 1 });
  });
});

describe('resumen con notas de crédito', () => {
  it('el IVA resta igual que el total: FACT 112 con IVA 12 y NCRE 56 con IVA 6', () => {
    const resumen = resumenDeLaSeleccion([
      filaDte({ id: 'a', total: '112.00', iva: '12.00' }),
      filaDte({ id: 'b', tipoDte: 'NCRE', total: '56.00', iva: '6.00' }),
    ]);
    expect(resumen).toMatchObject({ total: '56.00', iva: '6.00' });
  });
});

describe('utilidades', () => {
  it('parte en grupos del tamaño pedido', () => {
    expect(enGrupos([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(enGrupos([], 2)).toEqual([]);
  });

  it('titula con serie y sin ella', () => {
    expect(tituloDeLaFila(filaDte())).toBe('FACT A-123');
    expect(tituloDeLaFila(filaDte({ serie: '' }))).toBe('FACT 123');
  });
});
