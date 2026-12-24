import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AplicacionesEnMemoria, LibroEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import { ConsultasEnMemoria, DocumentosEnMemoria, MovimientosEnMemoria } from '../../../pruebas/dobles-de-cartera.js';
import { AplicarAbono } from './aplicar-abono.js';
import { AplicarAbonoRecibido } from '../../apoyo/aplicaciones/aplicar-abono-recibido.js';
import { QuitarAplicacionDeAbono } from './quitar-aplicacion-de-abono.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const CLIENTE = crypto.randomUUID();
const operador = operadorDePrueba();

let documentos: DocumentosEnMemoria;
let consultas: ConsultasEnMemoria;
let aplicaciones: AplicacionesEnMemoria;
let libro: LibroEnMemoria;
let movimientos: MovimientosEnMemoria;
let auditoria: AuditoriaEnMemoria;
/** El último día en que quedó libre el saldo de la nota. */
let liberadoEl: string | null;

beforeEach(() => {
  documentos = new DocumentosEnMemoria();
  consultas = new ConsultasEnMemoria(documentos);
  aplicaciones = new AplicacionesEnMemoria();
  libro = new LibroEnMemoria();
  movimientos = new MovimientosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  liberadoEl = null;
});

const factura = (total = 11200) =>
  documentos.sembrar({ clienteId: CLIENTE, totalCentavos: total, fechaEmision: '2026-03-10' });
const nota = (cambios = {}) =>
  documentos.sembrar({
    clienteId: CLIENTE,
    clase: 'abono',
    tipo: 'nota_de_credito',
    vencimiento: null,
    totalCentavos: 5000,
    fechaEmision: '2026-03-20',
    ...cambios,
  });
import { CabidaEnMemoria } from '../../../pruebas/dobles-de-cabida.js';
import { CargaInicialEnMemoria } from '../../../pruebas/dobles-de-saldos.js';

const cabida = new CabidaEnMemoria();

describe('AplicarAbonoRecibido: la nota se aplica sola a su factura', () => {
  const aplicador = () =>
    new AplicarAbonoRecibido({
      documentos,
      consultas,
      aplicaciones,
      libro,
      cabida,
      reloj: new RelojFijo('2026-04-01'),
    });

  it('rebaja el cargo por el total de la nota, desde la fecha más reciente, y avisa a Libro de ventas', async () => {
    const cargo = factura();
    const abono = nota({ documentoAfectadoId: cargo.id });
    const avisos = await aplicador().ejecutar(operador, abono);
    expect(avisos).toEqual([]);
    expect(aplicaciones.vigentes()).toEqual([
      expect.objectContaining({ abonoId: abono.id, cargoId: cargo.id, montoCentavos: 5000, fecha: '2026-03-20' }),
    ]);
    expect(libro.ordenes).toEqual([{ documentoId: cargo.documentoId, procesado: true }]);
  });

  it('con menos saldo que la nota, aplica lo que falta y avisa del saldo a favor', async () => {
    const cargo = factura();
    consultas.saldos.set(cargo.id, 1200);
    const abono = nota({ documentoAfectadoId: cargo.id });
    const avisos = await aplicador().ejecutar(operador, abono);
    expect(aplicaciones.vigentes()[0]!.montoCentavos).toBe(1200);
    expect(avisos).toEqual([expect.stringContaining('38.00 de saldo a favor')]);
  });

  it('no aplica nada si la factura ya está saldada, si no está en la cartera o si ya no es vigente', async () => {
    const saldada = factura();
    consultas.saldos.set(saldada.id, 0);
    await aplicador().ejecutar(operador, nota({ documentoAfectadoId: saldada.id }));
    const anulada = documentos.sembrar({ clienteId: CLIENTE, estado: 'anulado' });
    await aplicador().ejecutar(operador, nota({ documentoAfectadoId: anulada.id }));
    await aplicador().ejecutar(operador, nota({ documentoAfectadoId: null }));
    await aplicador().ejecutar(operador, factura());
    expect(aplicaciones.lista).toHaveLength(0);
    expect(libro.ordenes).toHaveLength(0);
  });
});

describe('AplicarAbono: la aplicación a mano', () => {
  const aplicar = () =>
    new AplicarAbono({
      guardia: guardiaDePrueba(),
      documentos,
      consultas,
      aplicaciones,
      libro,
      reloj: new RelojFijo('2026-04-01'),
      liberaciones: { ultima: async () => liberadoEl },
      cargaInicial: new CargaInicialEnMemoria(),
      cabida,
    });

  it('reparte el saldo libre del abono entre varios cargos del cliente, todo o nada', async () => {
    const abono = nota({ totalCentavos: 9000 });
    const uno = factura();
    const dos = factura(4000);
    const resultado = await aplicar().ejecutar(operador, {
      abonoId: abono.id,
      aplicaciones: [
        { cargoId: uno.id, monto: '50.00' },
        { cargoId: dos.id, monto: '40.00' },
      ],
    });
    expect(resultado.id).toBe(abono.id);
    expect(aplicaciones.vigentes().map(({ montoCentavos, fecha }) => [montoCentavos, fecha])).toEqual([
      [5000, '2026-04-01'],
      [4000, '2026-04-01'],
    ]);
    expect(libro.ordenes).toHaveLength(2);
  });

  it('avisa con su campo si el abono ya tiene una aplicación vigente a ese cargo', async () => {
    const abono = nota({ totalCentavos: 10000 });
    const cargo = factura(30000);
    await aplicar().ejecutar(operador, { abonoId: abono.id, aplicaciones: [{ cargoId: cargo.id, monto: '40.00' }] });
    await expect(
      aplicar().ejecutar(operador, { abonoId: abono.id, aplicaciones: [{ cargoId: cargo.id, monto: '20.00' }] }),
    ).rejects.toMatchObject({
      codigo: 'cargo_ya_aplicado_por_este_abono',
      detalles: { campo: 'aplicaciones.0.cargoId' },
    });
    expect(aplicaciones.vigentes()).toHaveLength(1);
  });

  it('no aplica una nota con fecha anterior al día en que su saldo quedó libre; ese día sí', async () => {
    const abono = nota({ totalCentavos: 9000 });
    const cargo = factura();
    liberadoEl = '2026-03-25';
    const con = (fecha: string) =>
      aplicar().ejecutar(operador, { abonoId: abono.id, fecha, aplicaciones: [{ cargoId: cargo.id, monto: '1.00' }] });
    await expect(con('2026-03-24')).rejects.toMatchObject({ codigo: 'fecha_de_aplicacion_invalida' });
    await con('2026-03-25');
    expect(aplicaciones.vigentes()).toHaveLength(1);
  });

  it('rechaza pasarse del saldo libre y no guarda nada', async () => {
    const abono = nota({ totalCentavos: 3000 });
    const cargo = factura();
    await expect(
      aplicar().ejecutar(operador, { abonoId: abono.id, aplicaciones: [{ cargoId: cargo.id, monto: '30.01' }] }),
    ).rejects.toMatchObject({ codigo: 'aplicacion_excede_el_abono' });
    expect(aplicaciones.lista).toHaveLength(0);
  });

  it('rechaza un cargo de otro cliente, un abono anulado y una fecha anterior a la emisión', async () => {
    const abono = nota();
    const ajeno = documentos.sembrar({ clienteId: crypto.randomUUID() });
    await expect(
      aplicar().ejecutar(operador, { abonoId: abono.id, aplicaciones: [{ cargoId: ajeno.id, monto: '1.00' }] }),
    ).rejects.toMatchObject({ codigo: 'cargo_no_disponible' });
    const cargo = factura();
    await expect(
      aplicar().ejecutar(operador, {
        abonoId: abono.id,
        fecha: '2026-03-01',
        aplicaciones: [{ cargoId: cargo.id, monto: '1.00' }],
      }),
    ).rejects.toMatchObject({ codigo: 'fecha_de_aplicacion_invalida' });
    const anulado = nota({ estado: 'anulado' });
    await expect(
      aplicar().ejecutar(operador, { abonoId: anulado.id, aplicaciones: [{ cargoId: cargo.id, monto: '1.00' }] }),
    ).rejects.toMatchObject({ codigo: 'no_es_abono_con_saldo' });
  });

  it('no encuentra un abono que no existe', async () => {
    await expect(
      aplicar().ejecutar(operador, {
        abonoId: crypto.randomUUID(),
        aplicaciones: [{ cargoId: crypto.randomUUID(), monto: '1.00' }],
      }),
    ).rejects.toThrow();
  });
});

describe('QuitarAplicacionDeAbono', () => {
  const quitar = () =>
    new QuitarAplicacionDeAbono({
      guardia: guardiaDePrueba(),
      documentos,
      aplicaciones,
      movimientos,
      libro,
      auditoria,
      reloj: new RelojFijo('2026-04-01'),
      cargaInicial: new CargaInicialEnMemoria(),
    });

  async function aplicacionHecha() {
    const cargo = factura();
    const abono = nota();
    await aplicaciones.agregar([
      { abonoId: abono.id, cargoId: cargo.id, clienteId: CLIENTE, montoCentavos: 5000, fecha: '2026-03-20' },
    ]);
    return { cargo, aplicacion: aplicaciones.lista[0]! };
  }

  it('la deja no vigente, la audita con el motivo y devuelve el cargo a pendiente en Libro de ventas', async () => {
    const { cargo, aplicacion } = await aplicacionHecha();
    await quitar().ejecutar(operador, { aplicacionId: aplicacion.id, motivo: ' Se aplicó a la factura equivocada ' });
    expect(aplicaciones.vigentes()).toHaveLength(0);
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'cuentas-por-cobrar.aplicaciones-de-abonos',
      accion: 'quitar',
      registroId: aplicacion.id,
      motivo: 'Se aplicó a la factura equivocada',
      anterior: { monto: '50.00', vigente: true },
    });
    expect(libro.ordenes).toEqual([{ documentoId: cargo.documentoId, procesado: false }]);
  });

  it('no quita la aplicación automática de la nota a la factura que corrige', async () => {
    const cargo = factura();
    const abono = nota({ documentoAfectadoId: cargo.id });
    await aplicaciones.agregar([
      { abonoId: abono.id, cargoId: cargo.id, clienteId: CLIENTE, montoCentavos: 5000, fecha: '2026-03-20' },
    ]);
    await expect(
      quitar().ejecutar(operador, { aplicacionId: aplicaciones.lista[0]!.id, motivo: 'Error' }),
    ).rejects.toMatchObject({ codigo: 'aplicacion_automatica_no_se_quita' });
    expect(aplicaciones.vigentes()).toHaveLength(1);
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('si el cargo conserva otros movimientos, Libro de ventas lo sigue teniendo como procesado', async () => {
    const { cargo, aplicacion } = await aplicacionHecha();
    movimientos.conMovimientos.add(cargo.id);
    await quitar().ejecutar(operador, { aplicacionId: aplicacion.id, motivo: 'Error' });
    expect(libro.ordenes).toHaveLength(0);
  });

  it('pide motivo, no quita dos veces la misma aplicación y no encuentra la que no existe', async () => {
    const { aplicacion } = await aplicacionHecha();
    await expect(quitar().ejecutar(operador, { aplicacionId: aplicacion.id, motivo: '  ' })).rejects.toMatchObject({
      codigo: 'motivo_invalido',
    });
    await quitar().ejecutar(operador, { aplicacionId: aplicacion.id, motivo: 'Error' });
    await expect(
      quitar().ejecutar(operador, { aplicacionId: aplicacion.id, motivo: 'Otra vez' }),
    ).rejects.toMatchObject({
      codigo: 'aplicacion_no_vigente',
    });
    await expect(quitar().ejecutar(operador, { aplicacionId: crypto.randomUUID(), motivo: 'Error' })).rejects.toThrow();
    expect(auditoria.entradas).toHaveLength(1);
  });
});
