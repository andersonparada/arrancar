import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AplicacionesEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import { AjustesEnMemoria, CrucesEnMemoria, SaldosDeCobrosEnMemoria } from '../../../pruebas/dobles-de-saldos.js';
import { LiberadorDelCargo } from '../../apoyo/avisos/liberador-del-cargo.js';
import { DocumentosEnMemoria, FuncionesEnMemoria, MovimientosEnMemoria } from '../../../pruebas/dobles-de-cartera.js';
import { AnularPorAviso } from './anular-por-aviso.js';
import { EliminarPorAviso } from './eliminar-por-aviso.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();

let documentos: DocumentosEnMemoria;
let movimientos: MovimientosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let saldos: SaldosDeCobrosEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let anular: AnularPorAviso;
let eliminar: EliminarPorAviso;

beforeEach(() => {
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  documentos = new DocumentosEnMemoria();
  movimientos = new MovimientosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  saldos = new SaldosDeCobrosEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  const liberador = new LiberadorDelCargo({
    saldos,
    cruces: new CrucesEnMemoria(),
    ajustes: new AjustesEnMemoria(),
    auditoria,
    reloj: new RelojFijo(),
    publicadorEventos: publicador,
    aplicaciones: new AplicacionesEnMemoria(),
    consultasDeAplicaciones: { vigentesDe: async () => [] },
    lecturas: { nombreDelCliente: async () => 'Distribuidora' },
  });
  anular = new AnularPorAviso({
    liberador,
    funciones: new FuncionesEnMemoria(),
    guardia: guardiaDePrueba(unidadDeTrabajo),
    documentos,
    movimientos,
    traslados: { sustituyeCargos: async () => false },
    auditoria,
  });
  eliminar = new EliminarPorAviso({ guardia: guardiaDePrueba(unidadDeTrabajo), documentos });
});

const aviso = (documentoId: string | null, destino = 'cuentas-por-cobrar') => ({
  documentoId: documentoId ?? crypto.randomUUID(),
  destino,
  motivo: 'Error de captura',
});

describe('AnularPorAviso', () => {
  it('anula el cargo sin movimientos y lo audita con cómo estaba, en la misma unidad de trabajo', async () => {
    const cargo = documentos.sembrar({});
    await anular.ejecutar(operador, aviso(cargo.documentoId));
    expect(documentos.lista[0]!.estado).toBe('anulado');
    expect(documentos.anulados[0]).toMatchObject({ id: cargo.id, anuladoPor: operador.usuarioId });
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'cuentas-por-cobrar.documentos',
      accion: 'anular',
      registroId: cargo.id,
      motivo: 'Error de captura',
      anterior: { total: '112.00', estado: 'vigente' },
    });
  });

  it('rechaza el cargo con cobros, notas aplicadas o castigos vigentes y no toca nada', async () => {
    const cargo = documentos.sembrar({});
    movimientos.conMovimientos.add(cargo.id);
    await expect(anular.ejecutar(operador, aviso(cargo.documentoId))).rejects.toMatchObject({
      codigo: 'cargo_con_movimientos',
    });
    expect(documentos.lista[0]!.estado).toBe('vigente');
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('un abono suelta sus aplicaciones y se anula', async () => {
    const abono = documentos.sembrar({ clase: 'abono', vencimiento: null, tipo: 'nota_de_credito' });
    await anular.ejecutar(operador, aviso(abono.documentoId));
    expect(movimientos.soltados).toEqual([abono.id]);
    expect(documentos.lista[0]!.estado).toBe('anulado');
  });

  it('un cargo de «sin auxiliar» ya cobrado suelta cada cobro con su rastro y contesta cuánto quedó a favor', async () => {
    const cargo = documentos.sembrar({ origen: 'sin_auxiliar' });
    await saldos.agregarAplicaciones([
      {
        cobroId: crypto.randomUUID(),
        cargoId: cargo.id,
        clienteId: cargo.clienteId,
        montoCentavos: 5000,
        fecha: '2026-03-12',
        cruceId: null,
      },
    ]);
    const resultado = { avisos: [] as string[], quedoDineroAFavor: false };

    await anular.ejecutar(operador, { ...aviso(cargo.documentoId), resultado });

    expect(saldos.aplicaciones[0]!.vigente).toBe(false);
    expect(auditoria.entradas.map(({ recurso, accion }) => `${accion} ${recurso}`)).toEqual([
      'quitar cuentas-por-cobrar.aplicaciones',
      'anular cuentas-por-cobrar.documentos',
    ]);
    expect(publicador.publicados.map(({ nombre }) => nombre)).toEqual(['cuentas-por-cobrar.saldo_a_favor_desaplicado']);
    // Con el día en que se quita, no con el de la aplicación: el período en que se aplicó no cambia.
    expect(publicador.publicados[0]!.datos).toMatchObject({ cargoId: cargo.id, fecha: new RelojFijo().fecha });
    expect(resultado).toEqual({
      avisos: ['Quedaron Q50.00 a favor de Distribuidora: aplíquelos a otra factura o devuélvalos.'],
      quedoDineroAFavor: true,
    });
  });

  it('en lo ingresado, una retención, un castigo o lo perdonado aparte impiden anular y el mensaje lo dice', async () => {
    const cargo = documentos.sembrar({ origen: 'sin_auxiliar' });
    movimientos.conMovimientos.add(cargo.id);
    await expect(anular.ejecutar(operador, aviso(cargo.documentoId))).rejects.toMatchObject({
      codigo: 'cargo_con_movimientos',
      message: expect.stringContaining('retenciones descontadas'),
    });
  });

  it('es idempotente: sin documento aquí o ya anulado no hace nada', async () => {
    await anular.ejecutar(operador, aviso(null));
    const cargo = documentos.sembrar({ estado: 'anulado' });
    await anular.ejecutar(operador, aviso(cargo.documentoId));
    expect(auditoria.entradas).toHaveLength(0);
    expect(documentos.anulados).toHaveLength(0);
  });

  it('ignora el aviso de otro destino', async () => {
    const cargo = documentos.sembrar({});
    await anular.ejecutar(operador, aviso(cargo.documentoId, 'otro-modulo'));
    expect(documentos.lista[0]!.estado).toBe('vigente');
  });
});

describe('EliminarPorAviso', () => {
  it('rechaza eliminar un documento que ya está en la cartera: solo se anula', async () => {
    const cargo = documentos.sembrar({ serie: 'A', numero: '5' });
    await expect(eliminar.ejecutar(operador, aviso(cargo.documentoId))).rejects.toMatchObject({
      codigo: 'documento_en_cartera',
      message: expect.stringContaining('A-5'),
    });
  });

  it('sin documento aquí no hace nada', async () => {
    await expect(eliminar.ejecutar(operador, aviso(null))).resolves.toBeUndefined();
  });

  it('ignora el aviso de otro destino', async () => {
    const cargo = documentos.sembrar({});
    await expect(eliminar.ejecutar(operador, aviso(cargo.documentoId, 'otro-modulo'))).resolves.toBeUndefined();
  });
});
