import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EntradaPorFacturar } from '../../servicios/por-facturar.api';
import { posterioresDe, lineasDeLaEntrada } from './detalle-de-la-entrada';
import {
  datosDeDevolucion,
  erroresDeBaja,
  erroresDeDevolucion,
  renglonesPendientes,
  unidadElegida,
} from './edicion-de-cierres';
import { alternarCubrible, cubribles, datosDeLiga, disponibles, erroresDeLiga } from './edicion-de-liga';
import { datosDeMeLlego, erroresDeMeLlego, meLlegoNuevo, resumenDeMeLlego } from './edicion-de-me-llego';
import { erroresDelPrecio, preciosNuevos, preciosSolicitados } from './edicion-de-precio';
import { resumenDeLiga } from './resumen-de-liga';
import { filtrarEntradas, senalesDe } from './senales';

beforeEach(() => setActivePinia(createPinia()));

const entrada = (cambios: Partial<EntradaPorFacturar> = {}): EntradaPorFacturar =>
  ({
    ...{ id: 'e1', numero: 7, fecha: '2026-12-20', anotadaEl: '2026-12-20', estado: 'vigente' },
    ...{ proveedorNombre: 'Agro Sur', numeroDeVale: 'V-1', tieneFoto: true, fotoRepetida: false },
    ...{ situacion: 'por_facturar', mismaPersona: false, sinPrecio: [], ligas: [], bajas: [], devoluciones: [] },
    renglones: [{ movimientoId: 'm1', articuloNombre: 'Urea', cantidad: '40', unidadBaseNombre: 'qq' }],
    porFacturar: [{ movimientoId: 'm1', articuloId: 'a1', porFacturar: '40.0000' }],
    ...cambios,
  }) as unknown as EntradaPorFacturar;

describe('señales de una entrada', () => {
  it('dice los días que lleva y lo que falta o llama la atención', () => {
    const rara = entrada({ tieneFoto: false, numeroDeVale: null, fotoRepetida: true, anotadaEl: '2026-12-22' });

    const textos = senalesDe(rara, '2026-12-29').map((s) => s.texto);

    expect(textos).toEqual(['9 días sin factura', 'Sin foto', 'Sin vale', 'Foto repetida', 'Se anotó después']);
  });

  it('una cerrada ya no cuenta días', () => {
    expect(senalesDe(entrada({ situacion: 'facturada' }), '2026-12-29')).toEqual([]);
  });

  it('busca por producto sin tildes y pone primero la pendiente más antigua', () => {
    const lista = [entrada({ id: 'b', fecha: '2026-12-22' }), entrada({ id: 'a', fecha: '2026-12-01' })];

    const filtradas = filtrarEntradas(lista, { texto: 'uréa', soloPendientes: true });

    expect(filtradas.map((e) => e.id)).toEqual(['a', 'b']);
  });
});

const sinLotes = () => ({ llevaLotes: false, pideVencimiento: false });

describe('me llegó', () => {
  it('pide proveedor, bodega, producto y cantidad, y el precio es opcional', () => {
    const nueva = meLlegoNuevo('2026-12-29', 'Ana');

    expect(Object.keys(erroresDeMeLlego(nueva, sinLotes))).toEqual([
      'proveedorId',
      'bodegaId',
      'renglones.0.articuloId',
      'renglones.0.cantidad',
    ]);
  });

  it('sin precio lo envía nulo y lo dice en el resumen', () => {
    const edicion = { ...meLlegoNuevo('2026-12-29', ''), proveedorId: 'p', bodegaId: 'b' };
    Object.assign(edicion.renglones[0]!, { articuloId: 'a', cantidad: ' 40 ' });

    const datos = datosDeMeLlego(edicion, 'clave');
    const nombres = { proveedor: 'Agro', bodega: 'Central', articulos: () => 'Urea', unidades: () => 'qq' };
    const resumen = resumenDeMeLlego(edicion, nombres);

    expect(datos).toMatchObject({ recibidoPor: null, numeroDeVale: null, claveDeIdempotencia: 'clave' });
    expect(datos.renglones[0]).toMatchObject({ cantidad: '40', precio: null });
    expect(resumen.split('\n').slice(0, 3)).toEqual(['Agro', 'Urea: 40 qq', 'Bodega: Central']);
    expect(resumen).toContain('último precio conocido');
  });

  it('con combustible exige galones', () => {
    const edicion = meLlegoNuevo('2026-12-29', '');
    Object.assign(edicion.renglones[0]!, { monto: '100', combustibleId: 'c' });

    expect(erroresDeMeLlego(edicion, sinLotes)['renglones.0.galones']).toBeDefined();
  });
});

describe('lote nuevo al anotar', () => {
  const conLotes = () => ({ llevaLotes: true, pideVencimiento: true });

  it('pide el lote de la etiqueta y su vencimiento, y lo envía sin lote elegido', () => {
    const edicion = meLlegoNuevo('2026-12-29', '');
    Object.assign(edicion.renglones[0]!, { articuloId: 'a', cantidad: '2', conLoteNuevo: true, loteId: 'viejo' });

    const errores = erroresDeMeLlego(edicion, conLotes);
    Object.assign(edicion.renglones[0]!, { loteCodigo: ' L-9 ', loteVencimiento: '2027-05-01' });

    expect(errores['renglones.0.loteCodigo']).toBeDefined();
    expect(errores['renglones.0.loteVencimiento']).toBeDefined();
    expect(datosDeMeLlego(edicion, 'k').renglones[0]).toMatchObject({
      loteId: null,
      loteNuevo: { codigo: 'L-9', fechaDeVencimiento: '2027-05-01' },
    });
  });
});

describe('lo anotado en otra unidad', () => {
  const enQuintales = {
    renglones: [
      {
        ...{ movimientoId: 'm1', articuloNombre: 'Urea', cantidad: '2000.0000', unidadBaseNombre: 'Libra' },
        ...{ cantidadEscrita: '20.0000', unidadEscritaSimbolo: 'qq' },
      },
    ],
    porFacturar: [{ movimientoId: 'm1', articuloId: 'a1', porFacturar: '1500.0000', unidadEscritaId: 'u-qq' }],
  };

  it('muestra primero lo escrito y lo pendiente en esa unidad', () => {
    const [linea] = lineasDeLaEntrada(entrada(enQuintales as never));

    expect(linea!.texto).toBe('20.00 qq (2,000.00 Libra) · sin factura 15.00 qq');
  });

  it('devolver o no pagar se pide en la unidad en que se anotó', () => {
    const [renglon] = renglonesPendientes(entrada(enQuintales as never));

    expect(unidadElegida(renglon!)).toEqual({ pendiente: '15', unidadNombre: 'qq', unidadId: 'u-qq' });
    expect(
      erroresDeDevolucion({ fecha: '', motivo: 'x', seLaLlevo: 'y', renglones: [renglon!] }).renglones,
    ).toBeDefined();
  });
});

describe('cerrar lo anotado cuando la conversión no es exacta', () => {
  /** Lo que se enviaría al devolver `cantidad` de un renglón anotado en otra unidad que ya tuvo un cierre parcial. */
  function enviado(anotado: [string, string, string], cantidad: string, unidad?: string) {
    const [enBase, escrito, porFacturar] = anotado;
    const una = entrada({
      renglones: [
        {
          ...{ movimientoId: 'm1', articuloNombre: 'Urea', unidadBaseNombre: 'kg' },
          ...{ cantidad: enBase, cantidadEscrita: escrito, unidadEscritaSimbolo: 'qq' },
        },
      ] as never,
      porFacturar: [{ movimientoId: 'm1', porFacturar, unidadEscritaId: 'u-qq' }] as never,
    });
    const [renglon] = renglonesPendientes(una);
    const escrita = { ...renglon!, cantidad, unidadId: unidad ?? renglon!.unidadId };
    const edicion = { fecha: '', motivo: 'x', seLaLlevo: 'y', renglones: [escrita] };
    expect(erroresDeDevolucion(edicion)).toEqual({});
    return datosDeDevolucion(edicion, 'k').renglones[0];
  }

  it.each([
    ['9 qq con 2 devueltos (convertir 7 se pasaría)', ['408.2331', '9', '317.5146'], '7'],
    ['5 qq con 1 devuelto (convertir 4 dejaría resto)', ['226.7962', '5', '181.4370'], '4'],
  ] as const)('%s: todo lo que queda va exacto en la base', (_caso, anotado, cantidad) => {
    expect(enviado([...anotado], cantidad)).toMatchObject({ cantidad: anotado[2], unidadId: null });
  });

  it('una parte va en la unidad en que se anotó, o en la base si se elige', () => {
    expect(enviado(['408.2331', '9', '317.5146'], '2')).toMatchObject({ cantidad: '2', unidadId: 'u-qq' });
    expect(enviado(['72', '3', '72'], '5', '')).toMatchObject({ cantidad: '5', unidadId: null });
  });

  it('un resto que en la otra unidad se ve como cero se cierra en la base', () => {
    expect(enviado(['226.7962', '5', '0.0001'], '0.0001')).toMatchObject({ cantidad: '0.0001', unidadId: null });
  });
});

describe('devolver, no pagar y completar el precio', () => {
  const renglones = () => renglonesPendientes(entrada());

  it('no deja pasar de lo pendiente ni enviar sin cantidades', () => {
    const sinNada = { fecha: '', motivo: 'roto', seLaLlevo: 'piloto', renglones: renglones() };
    const deMas = { ...sinNada, renglones: renglones().map((r) => ({ ...r, cantidad: '41' })) };

    expect(erroresDeDevolucion(sinNada).renglones).toBeDefined();
    expect(erroresDeDevolucion(deMas).m1).toBe('Solo quedan 40 qq sin factura.');
  });

  it('la baja pide clase, motivo y soporte', () => {
    const baja = { fecha: '', claseDeBaja: null, motivo: '', soporte: '', renglones: renglones() };

    expect(Object.keys(erroresDeBaja(baja))).toEqual(['renglones', 'claseDeBaja', 'motivo', 'soporte']);
  });

  const anotada = {
    orden: 1,
    articuloNombre: 'Diésel',
    cantidad: '3.0000',
    unidadBaseNombre: 'gal',
    cantidadEscrita: '3.0000',
  };

  it('completar el precio pide el monto de cada línea', () => {
    const sinPrecio = [{ ...anotada, montoEscrito: null, precioConIva: true, combustibleId: null, galones: null }];

    const precios = preciosNuevos(entrada({ sinPrecio: sinPrecio as never }));

    expect(precios[0]).toMatchObject({ orden: 1, nombre: 'Diésel: 3.00 gal', monto: '' });
    expect(erroresDelPrecio(precios)['1.monto']).toBeDefined();
  });

  it('completar el precio no pierde el IVA ni los galones que ya se habían dicho', () => {
    const dicho = { montoEscrito: '84.00', precioConIva: false, combustibleId: 'c', galones: '3.0000' };

    const precios = preciosNuevos(entrada({ sinPrecio: [{ ...anotada, ...dicho }] as never }));

    expect(preciosSolicitados(precios)).toEqual([
      { orden: 1, monto: '84.00', precioConIva: false, combustible: { combustibleId: 'c', galones: '3' } },
    ]);
  });
});

describe('ligar una factura', () => {
  const todos = cubribles([entrada()]);
  const linea = { lineaId: 'l1', descripcion: '', costo: '100', elegidas: [], cantidadFacturada: '' };

  it('al marcar propone lo pendiente, y otra línea ya no lo ofrece', () => {
    const marcada = alternarCubrible(todos, linea, 'm1');
    const otra = { ...linea, lineaId: 'l2' };

    expect(marcada.cantidadFacturada).toBe('40');
    expect(disponibles(todos, [marcada, otra], otra)).toEqual([]);
    expect(alternarCubrible(todos, marcada, 'm1')).toMatchObject({ elegidas: [], cantidadFacturada: '' });
  });

  it('solo envía las líneas con algo marcado', () => {
    const lineas = [alternarCubrible(todos, linea, 'm1'), { ...linea, lineaId: 'l2' }];

    const datos = datosDeLiga('doc', lineas, { clave: 'k', motivo: ' ' });

    expect(datos.motivoDeLaDiferencia).toBeNull();
    expect(datos.lineas).toEqual([{ lineaId: 'l1', cantidadFacturada: '40', entradas: [{ movimientoId: 'm1' }] }]);
    expect(erroresDeLiga([linea]).lineas).toBeDefined();
  });

  it('el resumen dice la diferencia solo si la hay', () => {
    const resultado = { ligaId: null, fecha: '', avisos: [], renglones: [{}] as never };

    expect(resumenDeLiga({ ...resultado, ajuste: { enBodega: '0.00', yaSalido: '0.00' } })).toBe(
      'La factura cubre una entrada.',
    );
    expect(resumenDeLiga({ ...resultado, ajuste: { enBodega: '5.00', yaSalido: '0.00' } })).toContain('bodega');
  });

  it('el resumen dice el precio por unidad que resulta y los avisos', () => {
    const renglon = { movimientoId: 'm1', cantidad: '40.0000', costoRecibido: '10000.00', costoFacturado: '10200.00' };
    const ensayo = { ligaId: null, fecha: '2026-12-22', renglones: [renglon], avisos: ['Ojo.'] };

    const resumen = resumenDeLiga({ ...ensayo, ajuste: { enBodega: '200.00', yaSalido: '0.00' } }, todos);

    expect(resumen).toContain('Urea: se anotó a');
    expect(resumen).toContain('250.00');
    expect(resumen).toContain('255.00');
    expect(resumen).toContain('Ojo.');
  });
});

describe('ficha de la entrada', () => {
  it('enseña el costo solo a quien ve costos y dice si es estimado', () => {
    const renglon = { movimientoId: 'm1', articuloNombre: 'Urea', cantidad: '40', unidadBaseNombre: 'qq' };
    const saldo = { movimientoId: 'm1', porFacturar: '40', origenDelCosto: 'ultima_compra' };
    const una = entrada({ renglones: [{ ...renglon, costoTotal: '10000.00' }], porFacturar: [saldo] } as never);

    expect(lineasDeLaEntrada(una)[0]!.texto).not.toContain('costo');
    expect(lineasDeLaEntrada(una, true)[0]!.texto).toContain('estimado según la última compra');
  });

  it('lista lo que está en bodega y lo que espera precio, y lo que se puede deshacer', () => {
    const ligas = [
      { ligaId: 'g', fecha: '2026-12-21' },
      { ligaId: 'g', fecha: '2026-12-21' },
    ];
    const sinPrecio = [{ orden: 2, articuloNombre: 'Cal', cantidad: '1', unidadBaseNombre: 'qq' }];
    const una = entrada({ ligas: ligas as never, sinPrecio: sinPrecio as never });

    expect(lineasDeLaEntrada(una).map((l) => l.nombre)).toEqual(['Urea', 'Cal']);
    expect(posterioresDe(una)).toHaveLength(1);
  });
});
