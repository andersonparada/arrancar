import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { OpcionesDeOrden, PedidoAnterior } from '../../servicios/ordenes.api';
import {
  ayudaDelPrecio,
  enlaceDeWhatsApp,
  estaAtrasada,
  numeroDeOrden,
  textoDelAvance,
  estadoDeOrden,
} from './detalles-de-orden';
import {
  clasificacionDe,
  conElPedido,
  conElProducto,
  datosDeOrden,
  numeroCorto,
  ordenNueva,
  renglonNuevo,
} from './edicion-de-orden';
import { faltantesDe, sumaEscrita } from './revision-de-orden';

beforeEach(() => setActivePinia(createPinia()));

const concepto = { tipoPorOmision: 'bien' as const, esInventario: false, esActivoFijo: false };
const opciones: OpcionesDeOrden = {
  ...{ proveedores: [], productos: [], localidades: [], departamentos: [], monedas: [], combustibles: [] },
  conBodega: true,
  localidadObligatoria: false,
  conceptos: [
    { ...concepto, id: 'abono', nombre: 'Abonos', esInventario: true },
    { ...concepto, id: 'flete', nombre: 'Fletes', tipoPorOmision: 'servicio' },
    { ...concepto, id: 'bomba', nombre: 'Equipo', esActivoFijo: true },
  ],
};
const urea = { id: 'urea', nombre: 'Urea', unidadBaseId: 'lb', unidades: [] };
const anterior: PedidoAnterior = {
  ...{ descripcion: 'Urea', conceptoId: 'abono', tipo: 'bien', destinoDelCosto: 'inventario' },
  ...{ articuloId: 'urea', unidadId: 'qq', unidadNombre: 'Quintal', cantidad: '40.0000' },
  ...{ precioUnitario: '280.000000', precioConIva: true, moneda: 'GTQ', fecha: '2027-01-02' },
};

describe('escribir una orden sin saber de contabilidad', () => {
  it('el producto trae su nombre, su unidad y para qué es', () => {
    const renglon = conElProducto(renglonNuevo(), urea, opciones.conceptos);

    expect(renglon).toMatchObject({ descripcion: 'Urea', unidadId: 'lb', conceptoId: 'abono' });
    expect(clasificacionDe(renglon, opciones)).toEqual({ tipo: 'bien', destinoDelCosto: 'inventario' });
  });

  it('de lo que no está en el catálogo, para qué es decide si es servicio, bodega o equipo', () => {
    const de = (conceptoId: string, conBodega = true) =>
      clasificacionDe(renglonNuevo({ conceptoId }), { ...opciones, conBodega }).destinoDelCosto;

    expect([de('flete'), de('bomba'), de('abono'), de('abono', false)]).toEqual([
      'gasto',
      'activo_fijo',
      'inventario',
      'gasto',
    ]);
  });

  it('lo pedido antes ocupa el renglón en blanco y recuerda el precio', () => {
    const [primero, ...resto] = conElPedido(ordenNueva('2027-03-10'), anterior);

    expect(resto).toEqual([]);
    expect(primero).toMatchObject({ cantidad: '40', precioUnitario: '280', precioAnterior: '280.000000' });
  });

  it('el precio de otra moneda no se copia y se dice en la suya', () => {
    const [enDolares] = conElPedido(ordenNueva('2027-03-10'), { ...anterior, moneda: 'USD' });
    const [deQuetzales] = conElPedido({ ...ordenNueva('2027-03-10'), moneda: 'USD' }, anterior);

    expect([enDolares!.precioUnitario, deQuetzales!.precioUnitario]).toEqual(['', '']);
    expect(ayudaDelPrecio(enDolares!, 'GTQ')).toMatch(/US.*280\.00\. Fue en otra moneda: escriba el precio en GTQ/);
    expect(ayudaDelPrecio(deQuetzales!, 'USD')).toMatch(/Q.*280\.00/);
    expect(ayudaDelPrecio(enDolares!, 'USD')).not.toContain('otra moneda');
  });

  it('dice qué falta y junto a qué campo', () => {
    expect(Object.keys(faltantesDe(ordenNueva('2027-03-10'), opciones))).toEqual([
      'proveedorId',
      'lineas.0.descripcion',
      'lineas.0.conceptoId',
      'lineas.0.cantidad',
    ]);
  });

  it('arma lo que se envía: con precio no manda estimado y en quetzales no manda tipo de cambio', () => {
    const lineas = [renglonNuevo({ conceptoId: 'flete', descripcion: ' Flete ', cantidad: '1', precioUnitario: '50' })];
    const formulario = { ...ordenNueva('2027-03-10'), proveedorId: 'p', tipoDeCambioPactado: '8', lineas };

    const datos = datosDeOrden({ ...formulario, lineas: [{ ...lineas[0]!, montoEstimado: '9' }] }, opciones);

    expect(datos).toMatchObject({ tipoDeCambioPactado: null, fechaEsperada: null, localidadId: null });
    expect(datos.lineas[0]).toMatchObject({ descripcion: 'Flete', tipo: 'servicio', montoEstimado: null });
  });

  it('suma lo escrito solo si todo tiene precio o estimado', () => {
    const conPrecio = renglonNuevo({ cantidad: '40', precioUnitario: '280' });
    const estimado = renglonNuevo({ montoEstimado: '100' });

    expect(sumaEscrita([conPrecio, estimado])).toBe(11300);
    expect(sumaEscrita([conPrecio, renglonNuevo({ cantidad: '1' })])).toBeNull();
    expect([numeroCorto('280.500000', 2), numeroCorto('40.0000')]).toEqual(['280.50', '40']);
  });
});

describe('cómo se ve una orden', () => {
  it('marca atrasada solo la enviada cuya fecha pasó', () => {
    const orden = { estado: 'vigente' as const, fechaEsperada: '2027-03-01' };

    expect(estaAtrasada(orden, '2027-03-02')).toBe(true);
    expect(estaAtrasada({ ...orden, estado: 'borrador' }, '2027-03-02')).toBe(false);
    expect(numeroDeOrden({ numero: 4, anioDeNumero: 0 })).toBe('Orden 4');
  });

  it('el enlace de WhatsApp pone el 502 a los celulares de ocho dígitos', () => {
    expect(enlaceDeWhatsApp('5555-1234', 'hola ya')).toBe('https://wa.me/50255551234?text=hola%20ya');
  });
});

describe('lo que ya llegó y el precio que no debe arrastrarse', () => {
  const resumen = { lineas: 1, completas: 0, recibida: '25.0000', pedida: '40.0000', unidadNombre: 'Quintal' };

  it('la tarjeta dice «25 de 40» o cuántas cosas van completas', () => {
    expect(textoDelAvance({ avance: null })).toBeNull();
    expect(textoDelAvance({ avance: resumen })).toMatch(/^25 de 40/);
    const varias = { ...resumen, lineas: 3, completas: 1, recibida: null, pedida: null };
    expect(textoDelAvance({ avance: varias })).toBe('1 de 3 completas');
  });

  it('el estado dice si llegó en parte o todo', () => {
    expect(estadoDeOrden({ estado: 'vigente', avance: null })).toBe('Enviada');
    expect(estadoDeOrden({ estado: 'vigente', avance: resumen })).toBe('Recibida en parte');
    expect(estadoDeOrden({ estado: 'vigente', avance: { ...resumen, completas: 1 } })).toBe('Recibida');
    expect(estadoDeOrden({ estado: 'cerrada', avance: resumen })).toBe('Cerrada');
  });

  it('al cambiar de producto no queda el precio del anterior', () => {
    const antes = renglonNuevo({
      ...{ precioUnitario: '280', montoEstimado: '5', precioAnterior: '270', monedaAnterior: 'GTQ' },
      ...{ precioConIva: false, exento: true, sinIvaAnterior: true },
    });
    const limpio = { precioUnitario: '', montoEstimado: '', precioAnterior: null, precioConIva: true, exento: false };

    expect(conElProducto(antes, urea, opciones.conceptos)).toMatchObject(limpio);
    expect(conElProducto(antes, undefined, opciones.conceptos)).toMatchObject(limpio);
  });

  it('el precio de la última vez dice si venía sin IVA', () => {
    const anterior = { precioAnterior: '280', monedaAnterior: 'GTQ', sinIvaAnterior: true };

    expect(ayudaDelPrecio(anterior, 'GTQ')).toContain('más IVA');
  });
});
