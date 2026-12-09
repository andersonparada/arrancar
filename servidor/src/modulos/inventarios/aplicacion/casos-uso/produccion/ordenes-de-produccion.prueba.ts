import { beforeEach, describe, expect, it } from 'vitest';
import { ExistenciaNegativa } from '../../../dominio/costeo/errores.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { DocumentoDeOtroModulo } from '../../../dominio/errores-de-venta.js';
import { dependenciasDeProduccionEnMemoria } from '../../../pruebas/dobles-de-produccion.js';
import { dependenciasDeVentasEnMemoria } from '../../../pruebas/dobles-de-ventas.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';
import { AnularDocumento } from '../movimientos/anular-documento.js';
import { AnularDocumentoDeOrigen } from '../ventas/anular-documento-de-origen.js';
import { RegistrarEntradaDeProduccion } from './registrar-entrada-de-produccion.js';
import { RegistrarSalidaAProduccion } from './registrar-salida-a-produccion.js';

const MODULO = 'cultivos';

let e: EscenarioDelKardex;
let salidaAProduccion: RegistrarSalidaAProduccion;
let entradaDeProduccion: RegistrarEntradaDeProduccion;
let anularDeOrigen: AnularDocumentoDeOrigen;
let lotes: ReturnType<typeof dependenciasDeProduccionEnMemoria>['lotes'];

beforeEach(() => {
  e = new EscenarioDelKardex();
  salidaAProduccion = new RegistrarSalidaAProduccion(e.dependencias);
  const deProduccion = dependenciasDeProduccionEnMemoria(e.dependencias, e.kardex);
  lotes = deProduccion.lotes;
  entradaDeProduccion = new RegistrarEntradaDeProduccion(deProduccion);
  anularDeOrigen = new AnularDocumentoDeOrigen(dependenciasDeVentasEnMemoria(e.dependencias, e.kardex));
});

const consumir = (origenId: string, cantidad: string, fecha = '2026-09-05') =>
  salidaAProduccion.ejecutar(e.operador, {
    origen: { modulo: MODULO, documentoId: origenId },
    bodegaId: BODEGA,
    fecha,
    renglones: [{ articuloId: ARTICULO, cantidad }],
  });

const producir = (origenId: string, cantidad: string, costoCentavos: number) =>
  entradaDeProduccion.ejecutar(e.operador, {
    origen: { modulo: MODULO, documentoId: origenId },
    bodegaId: BODEGA,
    fecha: '2026-09-05',
    renglones: [{ articuloId: ARTICULO, cantidad, costoCentavos }],
  });

const documentoDe = (id: string) => e.kardex.documentosGuardados.get(id)!;

describe('inventarios.registrar_salida_a_produccion', () => {
  it('saca de la bodega al costo del método y lo deja ligado a su origen', async () => {
    await e.registrarEntrada();

    const respuesta = await consumir('aplicacion-1', '40');

    expect(respuesta).toMatchObject({
      costoCentavos: 8_000,
      porLinea: [{ articuloId: ARTICULO, costoCentavos: 8_000 }],
    });
    expect(documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'salida_a_produccion',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'aplicacion-1',
      destino: null,
    });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(60_0000n);
  });

  it('es idempotente: repetir la orden devuelve la misma salida y no mueve el kardex', async () => {
    await e.registrarEntrada();
    const primera = await consumir('aplicacion-1', '40');
    const movimientos = e.kardex.movimientos.length;

    expect(await consumir('aplicacion-1', '40')).toEqual(primera);
    expect(e.kardex.movimientos).toHaveLength(movimientos);
  });

  it('el mismo origen puede tener una salida y una entrada, cada una con su clase', async () => {
    await e.registrarEntrada();

    const salida = await consumir('orden-1', '10');
    const entrada = await producir('orden-1', '5', 3_000);

    expect(salida.documentoId).not.toBe(entrada.documentoId);
  });

  it('no deja la existencia negativa ni consume una salida sin renglones', async () => {
    await e.registrarEntrada();

    await expect(consumir('aplicacion-1', '101')).rejects.toThrow(ExistenciaNegativa);
    await expect(
      salidaAProduccion.ejecutar(e.operador, {
        origen: { modulo: MODULO, documentoId: 'aplicacion-2' },
        bodegaId: BODEGA,
        fecha: '2026-09-05',
        renglones: [],
      }),
    ).rejects.toThrow(DocumentoInvalido);
  });
});

describe('inventarios.registrar_entrada_de_produccion', () => {
  it('mete a la bodega al costo fijo del origen y responde el costo por línea', async () => {
    const respuesta = await producir('cosecha-1', '50', 12_345);

    expect(respuesta).toMatchObject({
      costoCentavos: 12_345,
      porLinea: [{ articuloId: ARTICULO, costoCentavos: 12_345 }],
    });
    expect(documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'entrada_de_produccion',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'cosecha-1',
      causa: null,
    });
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ cantidad: 50_0000n, valor: 12_345n });
  });

  it('es idempotente: repetir la orden no duplica la entrada', async () => {
    const primera = await producir('cosecha-1', '50', 12_345);
    const movimientos = e.kardex.movimientos.length;

    expect(await producir('cosecha-1', '50', 12_345)).toEqual(primera);
    expect(e.kardex.movimientos).toHaveLength(movimientos);
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(50_0000n);
  });

  it('rechaza un costo negativo, fraccionario o que no es un número seguro', async () => {
    await expect(producir('c-1', '1', -1)).rejects.toThrow(DocumentoInvalido);
    await expect(producir('c-2', '1', 10.5)).rejects.toThrow(DocumentoInvalido);
    await expect(producir('c-3', '1', Number.NaN)).rejects.toThrow(DocumentoInvalido);
    expect(e.kardex.movimientos).toHaveLength(0);
  });
});

describe('inventarios.registrar_entrada_de_produccion con lote por código', () => {
  const conLote = (origenId: string, lote: { codigo: string } | null, loteId: string | null = null) =>
    entradaDeProduccion.ejecutar(e.operador, {
      origen: { modulo: MODULO, documentoId: origenId },
      bodegaId: BODEGA,
      fecha: '2026-09-05',
      renglones: [{ articuloId: ARTICULO, cantidad: '5', costoCentavos: 1_000, lote, loteId }],
    });

  beforeEach(() => {
    e.kardex.articulosDelCatalogo.set(ARTICULO, { ...e.kardex.articulosDelCatalogo.get(ARTICULO)!, manejaLotes: true });
  });

  it('crea el lote si no existe y lo reutiliza (sin distinguir mayúsculas) en la siguiente cosecha', async () => {
    await conLote('cosecha-1', { codigo: 'maiz-26a' });
    await conLote('cosecha-2', { codigo: 'MAIZ-26A' });

    expect(lotes.lotes).toHaveLength(1);
    expect(lotes.lotes[0]!.codigo).toBe('maiz-26a');
    expect(e.kardex.movimientos.map((m) => m.loteId)).toEqual([lotes.lotes[0]!.id, lotes.lotes[0]!.id]);
  });

  it('no acepta un lote por código junto con un loteId', async () => {
    await expect(conLote('cosecha-1', { codigo: 'L-1' }, 'lote-x')).rejects.toThrow(DocumentoInvalido);
    expect(lotes.lotes).toHaveLength(0);
  });

  it('un artículo que no maneja lotes no recibe lote nuevo', async () => {
    e.kardex.articulosDelCatalogo.set(ARTICULO, {
      ...e.kardex.articulosDelCatalogo.get(ARTICULO)!,
      manejaLotes: false,
    });

    await expect(conLote('cosecha-1', { codigo: 'L-1' })).rejects.toThrow('no maneja lotes');
  });
});

describe('anular desde el origen (A-14)', () => {
  const anular = (clase: 'salida_a_produccion' | 'entrada_de_produccion', documentoId: string) =>
    anularDeOrigen.ejecutar(e.operador, { origen: { modulo: MODULO, documentoId }, clase, motivo: 'Origen anulado' });

  it('anula la salida y devuelve la existencia, con su rastro en la auditoría', async () => {
    await e.registrarEntrada();
    const salida = await consumir('aplicacion-1', '40');

    await anular('salida_a_produccion', 'aplicacion-1');

    expect(documentoDe(salida.documentoId).estado).toBe('anulado');
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(100_0000n);
    expect(e.auditoria.acciones()).toContain('inventarios.salidas-a-produccion:anular');
  });

  it('anula la entrada si lo producido no se ha gastado, y no si ya salió', async () => {
    const entrada = await producir('cosecha-1', '50', 10_000);
    await consumir('aplicacion-1', '20');

    await expect(anular('entrada_de_produccion', 'cosecha-1')).rejects.toThrow(ExistenciaNegativa);
    await anular('salida_a_produccion', 'aplicacion-1');
    await anular('entrada_de_produccion', 'cosecha-1');

    expect(documentoDe(entrada.documentoId).estado).toBe('anulado');
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(0n);
    expect(e.auditoria.acciones()).toContain('inventarios.entradas-de-produccion:anular');
  });

  it('con el origen anulado, se puede volver a registrar', async () => {
    const primera = await producir('cosecha-1', '50', 10_000);
    await anular('entrada_de_produccion', 'cosecha-1');

    expect((await producir('cosecha-1', '50', 10_000)).documentoId).not.toBe(primera.documentoId);
  });

  it('desde Inventarios no se anula: lo dice el módulo de origen', async () => {
    const entrada = await producir('cosecha-1', '50', 10_000);

    await expect(
      new AnularDocumento(e.dependencias, 'entrada_de_produccion').ejecutar(
        e.operador,
        { documentoId: entrada.documentoId, motivo: 'Error' },
        e.vista,
      ),
    ).rejects.toThrow(DocumentoDeOtroModulo);
    expect(documentoDe(entrada.documentoId).estado).toBe('vigente');
  });
});
