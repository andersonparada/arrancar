import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  DevolucionDeObraAntesDeLaSalida,
  DevolucionDeObraMayorQueLaSalida,
  SalidaDeObraConDevoluciones,
} from '../../../dominio/errores-de-activo-fijo.js';
import { dependenciasDeObraEnMemoria } from '../../../pruebas/dobles-de-obra.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';
import { sinDevolucionesDeObra } from './guardia-de-devoluciones-de-obra.js';
import { AnularDocumento } from './anular-documento.js';
import { RegistrarDevolucionDeObra } from './registrar-devolucion-de-obra.js';

const ACTIVO = 'activo-1';

let e: EscenarioDelKardex;
let devolucion: RegistrarDevolucionDeObra;
let salidaId: string;
let movimientoDeSalidaId: string;

beforeEach(async () => {
  e = new EscenarioDelKardex();
  e.activosFijos.activo = true;
  e.activosFijos.activos.set(ACTIVO, {
    activoId: ACTIVO,
    codigo: 'AF-0001',
    descripcion: 'Bodega nueva',
    estado: 'en_construccion',
  });
  devolucion = new RegistrarDevolucionDeObra(dependenciasDeObraEnMemoria(e.dependencias, e.kardex));
  await e.registrarEntrada();
  const salida = await e.registrarSalida('10', {
    destino: 'obra_de_activo_fijo',
    conceptoDeGastoId: null,
    activoFijoId: ACTIVO,
    usoDeLaObra: 'mercaderia_para_uso_propio',
  });
  salidaId = salida.id;
  movimientoDeSalidaId = e.kardex.movimientos.find((m) => m.documentoId === salidaId)!.id;
  e.activosFijos.costosRecibidos.length = 0;
});

const devolver = (cantidad: string, fecha = '2026-09-03') =>
  devolucion.ejecutar(
    e.operador,
    { fecha, observaciones: null, renglones: [{ movimientoDeSalidaId, cantidad, unidadId: null }] },
    e.vista,
  );

describe('devolución de obra (U-7)', () => {
  it('vuelve la mercadería a la bodega al costo de la salida y manda a Activos fijos un costo negativo', async () => {
    const documento = await devolver('4');

    expect(documento).toMatchObject({ clase: 'devolucion_de_obra', costoTotal: '8.00' });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(94_0000n);
    expect(e.kardex.documentosGuardados.get(documento.id)).toMatchObject({ documentoRelacionadoId: salidaId });
    expect(e.activosFijos.costosRecibidos).toEqual([
      {
        activoId: ACTIVO,
        documentoDeInventarioId: documento.id,
        fecha: '2026-09-03',
        montoCentavos: -800,
        claseDeCosto: 'adquisicion',
      },
    ]);
  });

  it('no devuelve más de lo que salió (contando lo ya devuelto) ni antes de la salida', async () => {
    await devolver('6');

    await expect(devolver('5')).rejects.toThrow(DevolucionDeObraMayorQueLaSalida);
    await expect(devolver('1', '2026-09-01')).rejects.toThrow(DevolucionDeObraAntesDeLaSalida);
  });

  it('toma el candado del artículo y recién entonces lee lo ya devuelto (dos devoluciones simultáneas se turnan)', async () => {
    const dependencias = dependenciasDeObraEnMemoria(e.dependencias, e.kardex);
    const leer = dependencias.obra.salidasDeObra.bind(dependencias.obra);
    dependencias.obra.salidasDeObra = async (ids) => {
      e.kardex.orden.push('leer_salidas');
      return leer(ids);
    };
    e.kardex.orden.length = 0;

    await new RegistrarDevolucionDeObra(dependencias).ejecutar(
      e.operador,
      {
        fecha: '2026-09-03',
        observaciones: null,
        renglones: [{ movimientoDeSalidaId, cantidad: '1', unidadId: null }],
      },
      e.vista,
    );

    expect(e.kardex.orden.lastIndexOf('leer_salidas')).toBeGreaterThan(e.kardex.orden.indexOf('bloquear'));
  });

  it('rechaza un movimiento que no es de una salida a obra', async () => {
    const entrada = e.kardex.movimientos.find((m) => m.tipo === 'entrada')!;

    await expect(
      devolucion.ejecutar(
        e.operador,
        {
          fecha: '2026-09-03',
          observaciones: null,
          renglones: [{ movimientoDeSalidaId: entrada.id, cantidad: '1', unidadId: null }],
        },
        e.vista,
      ),
    ).rejects.toThrow(RecursoNoEncontrado);
  });

  it('si Activos fijos rechaza el costo, la devolución no queda', async () => {
    e.activosFijos.recibirCosto = async () => {
      throw new Error('El costo del activo quedaría negativo');
    };

    await expect(devolver('4')).rejects.toThrow('quedaría negativo');
  });

  it('al anularla avisa a Activos fijos con el activo de la salida', async () => {
    const documento = await devolver('4');

    await e.anular('devolucion_de_obra', documento.id);

    expect(e.activosFijos.avisosDeAnulacion).toEqual([{ documentoId: documento.id, activoId: ACTIVO }]);
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(90_0000n);
  });

  it('la salida con una devolución vigente no se anula hasta anular la devolución', async () => {
    const documento = await devolver('4');
    const anularSalida = new AnularDocumento(
      e.dependencias,
      'salida_por_consumo',
      sinDevolucionesDeObra(dependenciasDeObraEnMemoria(e.dependencias, e.kardex).obra),
    );
    const pedido = { documentoId: salidaId, motivo: 'Error' };

    await expect(anularSalida.ejecutar(e.operador, pedido, e.vista)).rejects.toThrow(SalidaDeObraConDevoluciones);

    await e.anular('devolucion_de_obra', documento.id);
    await expect(anularSalida.ejecutar(e.operador, pedido, e.vista)).resolves.toBeTruthy();
  });
});
