import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DocumentoDeVentaParaDestino } from '../../../core/contratos/libro-de-ventas.contratos.js';
import {
  CondicionesEnMemoria,
  DatosDelLibroEnMemoria,
  DocumentosEnMemoria,
  FuncionesEnMemoria,
  PlazoFijo,
  SaldosEnMemoria,
} from '../../pruebas/dobles-de-cartera.js';
import { AplicadorEnMemoria } from '../../pruebas/dobles-de-aplicaciones.js';
import { RecibirDocumento } from './recibir-documento.js';
import { guardiaDePrueba } from '../funciones/dobles-de-funciones.soporte.js';
import type { TrasladoDeLaDeuda } from '../apoyo/documentos/traslado-de-la-deuda.js';

const CLIENTE = crypto.randomUUID();
const operador = operadorDePrueba();

let documentos: DocumentosEnMemoria;
let condiciones: CondicionesEnMemoria;
let funciones: FuncionesEnMemoria;
let saldos: SaldosEnMemoria;
let aplicador: AplicadorEnMemoria;
let recibir: RecibirDocumento;

const llega = (cambios: Partial<DocumentoDeVentaParaDestino> = {}): DocumentoDeVentaParaDestino => ({
  documentoId: crypto.randomUUID(),
  tipo: 'factura',
  clase: 'cargo',
  clienteId: CLIENTE,
  documentoAfectadoId: null,
  facturaAnterior: null,
  fechaEmision: '2026-03-10',
  totalCentavos: 11200,
  moneda: 'GTQ',
  tieneVentaDeActivo: false,
  ...cambios,
});

beforeEach(() => {
  documentos = new DocumentosEnMemoria();
  condiciones = new CondicionesEnMemoria();
  funciones = new FuncionesEnMemoria(true);
  saldos = new SaldosEnMemoria();
  aplicador = new AplicadorEnMemoria();
  recibir = new RecibirDocumento({
    guardia: guardiaDePrueba(),
    documentos,
    condiciones,
    funciones,
    saldos,
    libro: new DatosDelLibroEnMemoria(),
    plazo: new PlazoFijo(1),
    aplicador,
    traslado: { preparar: async () => null, trasladar: async () => {} } as unknown as TrasladoDeLaDeuda,
  });
});

describe('RecibirDocumento: un cargo', () => {
  it('guarda la factura con la serie y el número del libro y vence un mes después por omisión', async () => {
    await recibir.ejecutar(operador, llega());
    expect(documentos.lista).toHaveLength(1);
    expect(documentos.lista[0]).toMatchObject({
      clase: 'cargo',
      serie: 'FACE',
      numero: '77',
      totalCentavos: 11200,
      vencimiento: '2026-04-10',
    });
  });

  it('usa los días de crédito que la empresa le dio al cliente', async () => {
    condiciones.guardadas.set(CLIENTE, { diasDeCredito: 15, limiteCentavos: null });
    await recibir.ejecutar(operador, llega());
    expect(documentos.lista[0]!.vencimiento).toBe('2026-03-25');
  });

  it('con cero días de crédito, vence el mismo día de la emisión', async () => {
    condiciones.guardadas.set(CLIENTE, { diasDeCredito: 0, limiteCentavos: null });
    await recibir.ejecutar(operador, llega());
    expect(documentos.lista[0]!.vencimiento).toBe('2026-03-10');
  });

  it('es idempotente: el mismo documento del libro no se guarda dos veces', async () => {
    const documento = llega();
    await recibir.ejecutar(operador, documento);
    const segunda = await recibir.ejecutar(operador, documento);
    expect(documentos.lista).toHaveLength(1);
    expect(segunda.avisos).toEqual([]);
  });

  it('avisa, sin bloquear, si el cliente pasa su límite de crédito', async () => {
    condiciones.guardadas.set(CLIENTE, { diasDeCredito: null, limiteCentavos: 10000 });
    saldos.saldo = 11200;
    const { avisos } = await recibir.ejecutar(operador, llega());
    expect(documentos.lista).toHaveLength(1);
    expect(avisos).toEqual(['El cliente debe Q112.00 y pasa su límite de crédito de Q100.00.']);
  });

  it('rechaza un documento que no está en quetzales', async () => {
    await expect(recibir.ejecutar(operador, llega({ moneda: 'USD' }))).rejects.toMatchObject({
      codigo: 'solo_quetzales_por_ahora',
    });
  });
});

describe('RecibirDocumento: un abono', () => {
  it('guarda la nota de crédito sin vencimiento, ligada a su factura', async () => {
    const factura = documentos.sembrar({ clienteId: CLIENTE });
    await recibir.ejecutar(
      operador,
      llega({ tipo: 'nota_de_credito', clase: 'abono', documentoAfectadoId: factura.documentoId, totalCentavos: 5000 }),
    );
    expect(documentos.lista[1]).toMatchObject({
      clase: 'abono',
      vencimiento: null,
      documentoAfectadoId: factura.id,
    });
  });

  it('rechaza la nota cuya factura no está en la cartera', async () => {
    await expect(
      recibir.ejecutar(
        operador,
        llega({ tipo: 'nota_de_credito', clase: 'abono', documentoAfectadoId: crypto.randomUUID() }),
      ),
    ).rejects.toMatchObject({ codigo: 'factura_de_la_nota_no_recibida' });
  });

  it('rechaza la nota que corrige la factura de otro cliente', async () => {
    const factura = documentos.sembrar({ clienteId: crypto.randomUUID() });
    await expect(
      recibir.ejecutar(
        operador,
        llega({ tipo: 'nota_de_credito', clase: 'abono', documentoAfectadoId: factura.documentoId }),
      ),
    ).rejects.toMatchObject({ codigo: 'nota_de_otro_cliente' });
  });

  it('una nota sobre una factura del sistema anterior se liga al saldo inicial que cita', async () => {
    const inicial = documentos.sembrar({
      origen: 'saldo_inicial',
      documentoId: null,
      clienteId: CLIENTE,
      serie: 'B',
      numero: '9',
    });
    await recibir.ejecutar(
      operador,
      llega({
        tipo: 'nota_de_credito',
        clase: 'abono',
        facturaAnterior: { serie: 'B', numero: '9', fecha: '2025-12-01' },
      }),
    );
    expect(documentos.lista[1]!.documentoAfectadoId).toBe(inicial.id);
  });

  it('avisa si la factura del sistema anterior no está cargada como saldo inicial', async () => {
    const { avisos } = await recibir.ejecutar(
      operador,
      llega({
        tipo: 'nota_de_credito',
        clase: 'abono',
        facturaAnterior: { serie: 'B', numero: '9', fecha: '2025-12-01' },
      }),
    );
    expect(documentos.lista[0]!.documentoAfectadoId).toBeNull();
    expect(avisos).toHaveLength(1);
  });
});

describe('RecibirDocumento con la cartera apagada (§24.8-A, VU-P5)', () => {
  beforeEach(() => {
    funciones.encendida = false;
  });

  it('rechaza una factura nueva: no es un hecho de la cartera', async () => {
    await expect(recibir.ejecutar(operador, llega())).rejects.toMatchObject({ codigo: 'cartera_apagada' });
    expect(documentos.lista).toHaveLength(0);
  });

  it('rechaza una nota cuya factura nunca pasó por la cartera', async () => {
    await expect(recibir.ejecutar(operador, llega({ tipo: 'nota_de_credito', clase: 'abono' }))).rejects.toMatchObject({
      codigo: 'cartera_apagada',
    });
  });

  it('acepta como excepción la nota de crédito sobre una factura que ya estaba, con la alerta del saldo a favor', async () => {
    const factura = documentos.sembrar({ clienteId: CLIENTE });
    const { avisos } = await recibir.ejecutar(
      operador,
      llega({ tipo: 'nota_de_credito', clase: 'abono', documentoAfectadoId: factura.documentoId }),
    );
    expect(documentos.lista).toHaveLength(2);
    expect(avisos).toEqual(['Hay saldo a favor: encienda la cartera para devolverlo o aplicarlo.']);
  });

  it('acepta también la nota de débito sobre una factura que ya estaba', async () => {
    const factura = documentos.sembrar({ clienteId: CLIENTE });
    const { avisos } = await recibir.ejecutar(
      operador,
      llega({ tipo: 'nota_de_debito', clase: 'cargo', documentoAfectadoId: factura.documentoId }),
    );
    expect(documentos.lista).toHaveLength(2);
    expect(avisos[0]).toContain('nota de débito');
  });
});

describe('RecibirDocumento: la aplicación de los abonos', () => {
  it('le pide al aplicador que aplique la nota ya guardada y suma sus avisos a los suyos', async () => {
    const factura = documentos.sembrar({ clienteId: CLIENTE });
    aplicador.avisos = ['La nota FACE-77 dejó Q10.00 de saldo a favor del cliente.'];
    const { avisos } = await recibir.ejecutar(
      operador,
      llega({ tipo: 'nota_de_credito', clase: 'abono', documentoAfectadoId: factura.documentoId }),
    );
    expect(aplicador.recibidos).toHaveLength(1);
    expect(aplicador.recibidos[0]).toMatchObject({ clase: 'abono', documentoAfectadoId: factura.id });
    expect(avisos).toEqual(aplicador.avisos);
  });

  it('un documento repetido no se aplica otra vez', async () => {
    const entrante = llega();
    await recibir.ejecutar(operador, entrante);
    await recibir.ejecutar(operador, entrante);
    expect(aplicador.recibidos).toHaveLength(1);
  });
});
