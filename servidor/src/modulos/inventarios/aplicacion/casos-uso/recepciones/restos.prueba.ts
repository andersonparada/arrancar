import { beforeEach, describe, expect, it } from 'vitest';
import type { CausaDeResto } from '../../../../core/contratos/inventarios-restos.contratos.js';
import { EscenarioDeRecepciones } from '../../../pruebas/escenario-de-recepciones.js';
import { DescartarResto } from './descartar-resto.js';
import { DevolverResto } from './devolver-resto.js';
import { VerOpcionesDeLaLinea } from './opciones-de-la-linea.js';
import { RechazarDocumentoConRecepciones } from './rechazar-documento-con-recepciones.js';

/** Factura de Q1,000.00 de la que se recibieron Q800.00: el resto es de Q200.00. */
let e: EscenarioDeRecepciones;

beforeEach(async () => {
  e = new EscenarioDeRecepciones();
  e.factura('f', 100_000n, { conceptoId: 'concepto', enPuente: true });
  e.nota('n', 'f', 20_000n);
});

const recibirCasiTodo = () => e.recibir([e.renglon('f', '8', '800.00')]);

const descartar = (causa: CausaDeResto, monto: string, cambios: { lineaCompensadaId?: string } = {}) =>
  new DescartarResto(e.dependencias).ejecutar(e.operador, {
    lineaId: 'f',
    causa,
    monto,
    motivo: 'No llegó',
    ...cambios,
  });

const devolver = (restoId: string) => new DevolverResto(e.dependencias).ejecutar(e.operador, restoId);
const pendiente = async (lineaId: string) => {
  const [linea] = await e.libro.buscar([lineaId]);
  return linea!.costoCentavos - linea!.aplicadoCentavos - linea!.restoCentavos!;
};

describe('descartar el resto de una línea', () => {
  it('saca solo ese monto, sin quitar la marca, y deja auditoría y evento', async () => {
    await recibirCasiTodo();

    await descartar('gasto', '150.00');

    expect(await pendiente('f')).toBe(5_000n);
    expect(e.libro.cambiosDeMarca).toEqual([]);
    const evento = e.base.publicador.publicados.at(-1)!;
    expect(evento.nombre).toBe('inventarios.resto_de_compra_descartado');
    expect(evento.datos).toMatchObject({ causa: 'gasto', montoCentavos: 15_000, enPuente: true });
  });

  it('admite varios restos por línea, con tope en lo pendiente', async () => {
    await recibirCasiTodo();
    await descartar('gasto', '150.00');
    await descartar('sin_soporte', '50.00');

    await expect(descartar('gasto', '0.01')).rejects.toMatchObject({ codigo: 'linea_sobrerrecibida' });
    expect(await pendiente('f')).toBe(0n);
  });

  it('sin nada aplicado se descarta la línea entera, no un resto', async () => {
    await expect(descartar('gasto', '200.00')).rejects.toMatchObject({ codigo: 'resto_no_descartable' });
  });

  it('con un resto, la línea entera no se descarta y lo descartado ya no se recibe', async () => {
    await recibirCasiTodo();
    await descartar('gasto', '200.00');

    await expect(e.descartar('f')).rejects.toMatchObject({ codigo: expect.stringMatching(/^linea_con_/) });
    await expect(e.recibir([e.renglon('f', '1', '0.01')])).rejects.toMatchObject({ codigo: 'linea_sobrerrecibida' });
  });

  it('el motivo es obligatorio y el monto, positivo', async () => {
    await recibirCasiTodo();

    await expect(descartar('gasto', '0.00')).rejects.toMatchObject({ codigo: 'monto_de_resto_invalido' });
  });
});

describe('el resto que cubre la nota de crédito', () => {
  it('descuenta de las dos líneas aunque no se haya recibido nada, y devolverlo lo repone en las dos', async () => {
    const { restoId } = await descartar('nota_de_credito', '200.00', { lineaCompensadaId: 'n' });

    expect([await pendiente('f'), await pendiente('n')]).toEqual([80_000n, 0n]);
    await devolver(restoId);
    expect([await pendiente('f'), await pendiente('n')]).toEqual([100_000n, 20_000n]);
    await expect(devolver(restoId)).rejects.toMatchObject({ codigo: 'resto_no_vigente' });
  });

  it('una nota de otra factura no la cubre', async () => {
    e.factura('g', 100_000n, { conceptoId: 'concepto' });
    e.nota('m', 'g', 20_000n);

    await expect(descartar('nota_de_credito', '200.00', { lineaCompensadaId: 'm' })).rejects.toMatchObject({
      codigo: 'resto_no_descartable',
    });
  });
});

describe('anular en el libro con un resto', () => {
  it('se rechaza en la factura y en la nota, y dice cuál devolver', async () => {
    await descartar('nota_de_credito', '200.00', { lineaCompensadaId: 'n' });
    const rechazar = new RechazarDocumentoConRecepciones(e.dependencias);

    for (const documentoId of ['doc-f', 'doc-n'])
      await expect(rechazar.ejecutar(e.operador, { documentoId })).rejects.toMatchObject({
        codigo: 'documento_con_restos',
      });
  });
});

describe('opciones de la línea', () => {
  const opciones = (lineaId: string) => new VerOpcionesDeLaLinea(e.dependencias).ejecutar(e.operador, lineaId);

  it('la nota ofrece cubrir las líneas de su factura por el menor de los dos pendientes', async () => {
    const vistas = await opciones('n');

    expect(vistas.compensables).toMatchObject([{ lineaId: 'f', pendiente: '1000.00', propuesta: '200.00' }]);
    expect(vistas.conEntradas).toBe(false);
  });

  it('la factura recibida en parte ofrece las causas, con la de la empresa marcada', async () => {
    e.causaDelResto = 'sin_soporte';
    await recibirCasiTodo();

    const { resto } = await opciones('f');

    expect(resto).toMatchObject({ monto: '200.00', propuesta: 'sin_soporte' });
    expect(resto!.causas).toContain('gasto');
  });
});
