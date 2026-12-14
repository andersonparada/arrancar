import { beforeEach, describe, expect, it } from 'vitest';
import { ExistenciaNegativa } from '../../../dominio/costeo/errores.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { DocumentoDeOtroModulo } from '../../../dominio/errores-de-venta.js';
import { dependenciasDeVentasEnMemoria } from '../../../pruebas/dobles-de-ventas.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';
import { AnularDocumento } from '../movimientos/anular-documento.js';
import { AnularDocumentoDeOrigen } from '../ventas/anular-documento-de-origen.js';
import { RegistrarSalidaParaOtroModulo } from './registrar-salida-para-otro-modulo.js';

const MODULO = 'ganaderia';
const CONCEPTO = 'concepto-medicinas';

let e: EscenarioDelKardex;
let salida: RegistrarSalidaParaOtroModulo;
let anularDeOrigen: AnularDocumentoDeOrigen;

beforeEach(() => {
  e = new EscenarioDelKardex();
  salida = new RegistrarSalidaParaOtroModulo(e.dependencias);
  anularDeOrigen = new AnularDocumentoDeOrigen(dependenciasDeVentasEnMemoria(e.dependencias, e.kardex));
});

const consumir = (aplicacionId: string, cantidad: string, conceptoDeGastoId: string | null = CONCEPTO) =>
  salida.ejecutar(e.operador, {
    origen: { modulo: MODULO, documentoId: aplicacionId },
    bodegaId: BODEGA,
    fecha: '2026-09-05',
    conceptoDeGastoId,
    renglones: [{ articuloId: ARTICULO, cantidad }],
  });

const documentoDe = (id: string) => e.kardex.documentosGuardados.get(id)!;

describe('inventarios.registrar_salida_para_otro_modulo', () => {
  it('saca al costo del método y deja una salida por consumo con destino otro_modulo ligada a su origen', async () => {
    await e.registrarEntrada();

    const respuesta = await consumir('aplicacion-1', '40');

    expect(respuesta).toMatchObject({ costoCentavos: 8_000, porLinea: [{ articuloId: ARTICULO }] });
    expect(documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'salida_por_consumo',
      destino: 'otro_modulo',
      conceptoDeGastoId: CONCEPTO,
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'aplicacion-1',
    });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(60_0000n);
  });

  it('publica salida_registrada con el módulo de destino y su referencia', async () => {
    await e.registrarEntrada();
    e.publicador.publicados.length = 0;

    await consumir('aplicacion-1', '10');

    const [evento] = e.publicador.publicados;
    expect(evento?.nombre).toBe('inventarios.salida_registrada');
    expect(evento?.datos).toMatchObject({
      destino: 'otro_modulo',
      conceptoDeGastoId: CONCEPTO,
      moduloDeDestino: MODULO,
      referenciaDeDestino: 'aplicacion-1',
    });
  });

  it('sin concepto de gasto toma el que propone el artículo', async () => {
    await e.registrarEntrada();

    const respuesta = await consumir('aplicacion-1', '10', null);

    expect(documentoDe(respuesta.documentoId).conceptoDeGastoId).toBe('concepto-1');
  });

  it('sin concepto en la orden ni en el artículo registra sin él, o rechaza si se exige', async () => {
    await e.registrarEntrada();
    e.kardex.articulosDelCatalogo.set(ARTICULO, {
      ...e.kardex.articulosDelCatalogo.get(ARTICULO)!,
      conceptoDeGastoId: null,
    });
    const orden = (exigirConceptoDeGasto: boolean) => ({
      origen: { modulo: MODULO, documentoId: `aplicacion-${exigirConceptoDeGasto}` },
      bodegaId: BODEGA,
      fecha: '2026-09-05',
      exigirConceptoDeGasto,
      renglones: [{ articuloId: ARTICULO, cantidad: '10' }],
    });

    await expect(salida.ejecutar(e.operador, orden(true))).rejects.toBeInstanceOf(DocumentoInvalido);
    const respuesta = await salida.ejecutar(e.operador, orden(false));
    expect(documentoDe(respuesta.documentoId).conceptoDeGastoId).toBeNull();
  });

  it('es idempotente: repetir la orden devuelve la misma salida y no mueve el kardex', async () => {
    await e.registrarEntrada();
    const primera = await consumir('aplicacion-1', '40');
    const movimientos = e.kardex.movimientos.length;

    const repetida = await consumir('aplicacion-1', '40');

    expect(repetida).toEqual(primera);
    expect(e.kardex.movimientos).toHaveLength(movimientos);
  });

  it('no deja la existencia negativa y rechaza una orden sin renglones', async () => {
    await e.registrarEntrada();

    await expect(consumir('aplicacion-1', '101')).rejects.toThrow(ExistenciaNegativa);
    await expect(
      salida.ejecutar(e.operador, {
        origen: { modulo: MODULO, documentoId: 'aplicacion-2' },
        bodegaId: BODEGA,
        fecha: '2026-09-05',
        renglones: [],
      }),
    ).rejects.toThrow(DocumentoInvalido);
  });
});

describe('anular la salida para otro módulo', () => {
  it('solo se anula desde su origen y devuelve la existencia', async () => {
    await e.registrarEntrada();
    const { documentoId } = await consumir('aplicacion-1', '40');

    const anulada = await anularDeOrigen.ejecutar(e.operador, {
      origen: { modulo: MODULO, documentoId: 'aplicacion-1' },
      clase: 'salida_por_consumo',
      motivo: 'La aplicación se anuló',
    });

    expect(anulada).toEqual({ documentoId });
    expect(documentoDe(documentoId).estado).toBe('anulado');
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(100_0000n);
    expect(e.publicador.nombres()).toContain('inventarios.documento_anulado');
  });

  it('la ruta de Inventarios la rechaza: es de otro módulo', async () => {
    await e.registrarEntrada();
    const { documentoId } = await consumir('aplicacion-1', '40');
    const anular = new AnularDocumento(e.dependencias, 'salida_por_consumo');

    await expect(anular.ejecutar(e.operador, { documentoId, motivo: 'x' }, e.vista)).rejects.toThrow(
      DocumentoDeOtroModulo,
    );
  });
});
