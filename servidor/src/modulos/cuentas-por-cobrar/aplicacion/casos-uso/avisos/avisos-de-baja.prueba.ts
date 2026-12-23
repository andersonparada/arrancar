import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DocumentosEnMemoria, MovimientosEnMemoria } from '../../../pruebas/dobles-de-cartera.js';
import { AnularPorAviso } from './anular-por-aviso.js';
import { EliminarPorAviso } from './eliminar-por-aviso.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();

let documentos: DocumentosEnMemoria;
let movimientos: MovimientosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let anular: AnularPorAviso;
let eliminar: EliminarPorAviso;

beforeEach(() => {
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  documentos = new DocumentosEnMemoria();
  movimientos = new MovimientosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  anular = new AnularPorAviso({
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

  it('un cargo de «sin auxiliar» ya cobrado suelta lo cobrado, que queda a favor, y se anula', async () => {
    const cargo = documentos.sembrar({ origen: 'sin_auxiliar' });
    movimientos.conMovimientos.add(cargo.id);
    await anular.ejecutar(operador, aviso(cargo.documentoId));
    expect(movimientos.cargosSoltados).toEqual([cargo.id]);
    expect(documentos.lista[0]!.estado).toBe('anulado');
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
