import { beforeEach, describe, expect, it } from 'vitest';
import {
  DocumentoConCorrecciones,
  ErrorDeRegistroDeObra,
  ErrorDeRegistroEnMesAbierto,
  ErrorDeRegistroMayorQueLaSalida,
  ErrorDeRegistroSinSalida,
} from '../../../dominio/errores-de-ajuste.js';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';
import { ARTICULO, BODEGA } from '../../../pruebas/escenario-del-kardex.js';

let e: EscenarioDeAjustes;
let salidaId: string;
let documentoDeLaSalidaId: string;

/** Entraron 1,000 lb a Q2.00 y el 10 de agosto se registraron 100 lb de salida (Q200.00); agosto ya está cerrado. */
beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada({ fecha: '2026-08-01', renglones: e.compra('1000', '2000.00') });
  const salida = await e.registrarSalida('100', { fecha: '2026-08-10' });
  documentoDeLaSalidaId = salida.id;
  salidaId = e.kardex.movimientos.find((m) => m.documentoId === salida.id)!.id;
  e.cierres.cerrados = ['2026-08-01'];
  e.publicador.publicados.length = 0;
});

const correccion = (cantidad: string, origen = salidaId) =>
  e.linea(cantidad, { causa: 'error_de_registro', movimientoDeOrigenId: origen });

describe('error_de_registro referido a la salida que corrige (V-6)', () => {
  it('entra al costo de esa salida, no al vigente, y no cambia el costo del método', async () => {
    const registrado = await e.registrarAjuste([correccion('90')]);

    const aprobado = await e.aprobarAjuste(registrado.id);

    expect(aprobado.lineas[0]).toMatchObject({
      causa: 'error_de_registro',
      movimientoDeOrigenId: salidaId,
      costoTotal: '180.00',
      requiereFactura: false,
    });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(9_900_000n);
    const entrada = e.kardex.movimientos.find((m) => m.movimientoDeOrigenId === salidaId && m.tipo === 'entrada')!;
    expect(entrada).toMatchObject({ costoDelMetodo: false, vigente: true });
  });

  it('el evento lleva la salida corregida y su destino original, y no el destino del sobrante', async () => {
    const registrado = await e.registrarAjuste([correccion('90')]);

    await e.aprobarAjuste(registrado.id);

    const [evento] = e.publicador.publicados;
    expect(evento!.datos).toMatchObject({
      renglones: [
        {
          causa: 'error_de_registro',
          movimientoDeOrigenId: salidaId,
          destinoDelSobrante: null,
          requiereFactura: false,
          costoCentavos: 18_000,
          destinoOriginal: {
            documentoId: documentoDeLaSalidaId,
            clase: 'salida_por_consumo',
            destino: 'gasto',
            conceptoDeGastoId: 'concepto-1',
          },
        },
      ],
    });
  });

  it('exige una salida real y vigente del mismo artículo', async () => {
    await expect(e.registrarAjuste([correccion('10', crypto.randomUUID())])).rejects.toThrow(ErrorDeRegistroSinSalida);
    const otroArticulo = e.linea('10', {
      articuloId: 'articulo-2',
      causa: 'error_de_registro',
      movimientoDeOrigenId: salidaId,
    });
    await expect(e.registrarAjuste([otroArticulo])).rejects.toThrow(ErrorDeRegistroSinSalida);
  });

  it('no pasa de lo que salió menos lo ya corregido, también entre las líneas de un mismo ajuste', async () => {
    await expect(e.registrarAjuste([correccion('101')])).rejects.toThrow(ErrorDeRegistroMayorQueLaSalida);
    await expect(e.registrarAjuste([correccion('60'), correccion('50')])).rejects.toThrow(
      ErrorDeRegistroMayorQueLaSalida,
    );
    const primero = await e.registrarAjuste([correccion('70')]);
    await e.aprobarAjuste(primero.id);

    await expect(e.registrarAjuste([correccion('31')])).rejects.toThrow(ErrorDeRegistroMayorQueLaSalida);
    expect((await e.registrarAjuste([correccion('30')])).estado).toBe('por_aprobar');
  });

  it('en un mes abierto no se corrige: se anula la salida y se registra bien (VC-3)', async () => {
    e.cierres.cerrados = [];

    await expect(e.registrarAjuste([correccion('10')])).rejects.toThrow(ErrorDeRegistroEnMesAbierto);
  });

  it('no corrige una salida a obra o uso propio (INV-A16 a)', async () => {
    const documento = e.kardex.documentosGuardados.get(documentoDeLaSalidaId)!;
    documento.destino = 'obra_de_activo_fijo';
    documento.activoFijoId = 'af1';

    await expect(e.registrarAjuste([correccion('10')])).rejects.toThrow(ErrorDeRegistroDeObra);
  });

  it('revisa de nuevo al aprobar: si otro ajuste ya corrigió lo mismo, no pasa', async () => {
    const uno = await e.registrarAjuste([correccion('60')]);
    const otro = await e.registrarAjuste([correccion('60')]);
    await e.aprobarAjuste(uno.id);

    await expect(e.aprobarAjuste(otro.id)).rejects.toThrow(ErrorDeRegistroMayorQueLaSalida);
  });

  it('una salida ya corregida no se anula hasta anular la corrección', async () => {
    const registrado = await e.registrarAjuste([correccion('10')]);
    await e.aprobarAjuste(registrado.id);
    e.cierres.cerrados = [];

    await expect(e.anularConGuardia('salida_por_consumo', documentoDeLaSalidaId)).rejects.toThrow(
      DocumentoConCorrecciones,
    );
    await e.anularAjuste(registrado.id);
    expect((await e.anularConGuardia('salida_por_consumo', documentoDeLaSalidaId)).estado).toBe('anulado');
  });
});
