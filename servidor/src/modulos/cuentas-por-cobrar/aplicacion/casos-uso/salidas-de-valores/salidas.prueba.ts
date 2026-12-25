import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { EscenarioDeSalidas, HOY_DE_LA_SALIDA } from '../../../pruebas/dobles-de-salidas.js';
import { AnularSalida } from './anular-salida.js';
import { DarSalida, type PeticionDeSalida } from './dar-salida.js';
import { ListarConceptosDeSalida } from './leer-salidas.js';

const operador = operadorDePrueba();
let e: EscenarioDeSalidas;

beforeEach(() => {
  e = new EscenarioDeSalidas();
});

const paraElDueno = { destino: 'dueno', efectivo: '300.00', entregadoA: 'Ana', motivo: 'Retiro' } as const;
const dar = (cambios: Partial<PeticionDeSalida> = {}) =>
  new DarSalida(e.dependencias()).ejecutar(operador, { ...paraElDueno, ...cambios });
const anular = (id: string, motivo = 'Error') => new AnularSalida(e.dependencias()).ejecutar(operador, { id, motivo });

describe('dar salida al dinero guardado', () => {
  it('la numera, la audita y publica todo lo que usará la partida', async () => {
    const salida = await dar({
      destino: 'gasto',
      conceptoId: crypto.randomUUID(),
      tipoDeComprobante: 'recibo',
      numeroDeComprobante: ' 88 ',
    });
    expect(salida).toMatchObject({ numero: '2027-1', fecha: HOY_DE_LA_SALIDA, numeroDeComprobante: '88' });
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.salidas-de-valores:crear']);
    expect(e.publicador.publicados.map(({ nombre }) => nombre)).toEqual([
      'cuentas-por-cobrar.salida_de_valores_registrada',
    ]);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({
      ...{ salidaId: salida.id, destino: 'gasto', efectivoCentavos: 30000, conceptoNombre: 'Servicios' },
      ...{ tipoDeComprobante: 'recibo', pagoDePlanillaId: null },
    });
  });

  it('no saca más de lo que hay, y el rechazo no dice la cifra', async () => {
    e.saldo = 29999;
    await expect(dar()).rejects.toMatchObject({
      codigo: 'efectivo_guardado_insuficiente',
      message: 'No hay tanto efectivo guardado en esa fecha.',
    });
    expect(e.publicador.publicados).toEqual([]);
  });

  it('rechaza el mes cerrado, la fecha futura, la ya contada y la pasada sin motivo', async () => {
    await expect(dar({ fecha: '2027-01-11' })).rejects.toMatchObject({ codigo: 'salida_de_valores_invalida' });
    e.ultimoConteo = '2027-01-08';
    await expect(dar({ fecha: '2027-01-07' })).rejects.toMatchObject({ codigo: 'dinero_ya_contado' });
    await expect(dar({ fecha: '2027-01-08' })).resolves.toBeDefined();
    const sinMotivo = { destino: 'banco', banco: 'BI', cuenta: '1', boleta: '2', motivo: undefined } as const;
    await expect(dar({ ...sinMotivo, fecha: '2027-01-09' })).rejects.toMatchObject({
      detalles: { campo: 'motivo' },
    });
    e.abierta = false;
    await expect(dar()).rejects.toMatchObject({ codigo: 'mes_de_salida_cerrado' });
  });

  it('cada destino pide lo suyo', async () => {
    await expect(dar({ motivo: ' ' })).rejects.toMatchObject({ detalles: { campo: 'motivo' } });
    await expect(dar({ destino: 'banco', banco: 'BI', cuenta: '---', boleta: '1' })).rejects.toMatchObject({
      detalles: { campo: 'cuenta' },
    });
    const gasto = { destino: 'gasto', conceptoId: crypto.randomUUID(), motivo: undefined } as const;
    await expect(dar({ ...gasto, tipoDeComprobante: 'recibo' })).rejects.toMatchObject({
      detalles: { campo: 'numeroDeComprobante' },
    });
    await expect(dar({ ...gasto, tipoDeComprobante: 'ninguno' })).rejects.toMatchObject({
      detalles: { campo: 'motivo' },
    });
    await expect(dar({ efectivo: '0.00' })).rejects.toMatchObject({ detalles: { campo: 'efectivo' } });
    await expect(dar({ entregadoA: 'A\u0000' })).rejects.toMatchObject({ detalles: { campo: 'entregadoA' } });
  });

  it('el gasto exige un concepto de gasto de la empresa', async () => {
    const gasto = { destino: 'gasto', conceptoId: crypto.randomUUID(), tipoDeComprobante: 'ninguno' } as const;
    e.concepto = { nombre: 'Otros ingresos', admiteGastos: false };
    await expect(dar(gasto)).rejects.toMatchObject({ codigo: 'concepto_de_gasto_no_disponible' });
    e.concepto = null;
    await expect(dar(gasto)).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });

  it('al banco solo sin el módulo Bancos, y una boleta no se usa dos veces', async () => {
    const banco = { destino: 'banco', banco: 'BI', cuenta: '01-22', boleta: 'A-123 45' } as const;
    await dar(banco);
    await expect(dar({ ...banco, cuenta: '0122', boleta: 'a12345' })).rejects.toMatchObject({
      codigo: 'boleta_repetida',
      message: 'Esa boleta ya está en la salida 2027-1.',
    });
    e.conBancos = true;
    await expect(dar({ ...banco, boleta: 'B-1' })).rejects.toMatchObject({ codigo: 'salida_al_banco_con_bancos' });
  });

  it('reenviar la misma clave no duplica, y con otros datos se rechaza', async () => {
    const claveDeIdempotencia = crypto.randomUUID();
    const primera = await dar({ claveDeIdempotencia });
    e.saldo = 0;
    await expect(dar({ claveDeIdempotencia })).resolves.toMatchObject({ id: primera.id });
    await expect(dar({ claveDeIdempotencia, efectivo: '1.00' })).rejects.toMatchObject({
      codigo: 'clave_de_idempotencia_reutilizada',
    });
    expect(e.salidas.salidas.size).toBe(1);
  });
});

describe('anular una salida', () => {
  it('queda anulada con la fecha de hoy, auditada y con su evento', async () => {
    const { id } = await dar();
    const anulada = await anular(id);
    expect(anulada).toMatchObject({ estado: 'anulado', fechaDeAnulacion: HOY_DE_LA_SALIDA });
    expect(e.auditoria.acciones().at(-1)).toBe('cuentas-por-cobrar.salidas-de-valores:anular');
    expect(e.publicador.publicados.at(-1)).toMatchObject({
      nombre: 'cuentas-por-cobrar.salida_de_valores_anulada',
      datos: { salidaId: id, fechaDeAnulacion: HOY_DE_LA_SALIDA },
    });
    await expect(anular(id)).rejects.toMatchObject({ codigo: 'salida_ya_anulada' });
  });

  it('la de Planilla no se anula desde aquí', async () => {
    const { id } = await dar({ destino: 'planilla', pagoDePlanillaId: crypto.randomUUID() });
    await expect(anular(id)).rejects.toMatchObject({ codigo: 'salida_de_planilla' });
  });
});

describe('los conceptos de un gasto', () => {
  it('siembra la lista inicial antes de darla: sin caja nadie más la sembraría', async () => {
    const pasos: string[] = [];
    const dependencias = {
      ...e.dependencias(),
      semillaDeConceptos: { ejecutar: async () => void pasos.push('sembrar') },
      conceptos: {
        buscar: async () => null,
        listar: async () => (pasos.push('listar'), []),
      },
    };
    await new ListarConceptosDeSalida(dependencias).ejecutar(operador);
    expect(pasos).toEqual(['sembrar', 'listar']);
  });
});
