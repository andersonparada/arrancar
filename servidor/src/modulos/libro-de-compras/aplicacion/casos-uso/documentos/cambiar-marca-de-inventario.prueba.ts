import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-baja.js';
import { InventarioNoEsBien, LineaConDosDestinosDelCosto } from '../../../dominio/errores-de-documento.js';
import type { LineaParaMarcar } from '../../../dominio/marca-de-inventario.js';
import type { MarcasDeInventario } from '../../puertos/puertos-de-marca-de-inventario.js';
import { CambiarMarcaDeInventario, MotivoDeMarcaFaltante } from './cambiar-marca-de-inventario.js';

class MarcasEnMemoria implements MarcasDeInventario {
  readonly lineas = new Map<string, LineaParaMarcar>();
  readonly cambios: Array<{ lineaId: string; esInventario: boolean; enPuenteDeInventario: boolean }> = [];

  async buscar(lineaId: string, documentoId: string): Promise<LineaParaMarcar | null> {
    const linea = this.lineas.get(lineaId);
    return linea && linea.documentoId === documentoId ? { ...linea } : null;
  }

  async cambiar(lineaId: string, marca: { esInventario: boolean; enPuenteDeInventario: boolean }): Promise<void> {
    this.cambios.push({ lineaId, ...marca });
    Object.assign(this.lineas.get(lineaId)!, marca);
  }
}

const operador = { empresaId: 'e1', cuentaId: 'c1', usuarioId: 'u1' } as Operador;
const linea = (cambios: Partial<LineaParaMarcar> = {}): LineaParaMarcar => ({
  lineaId: 'l1',
  documentoId: 'd1',
  documentoVigente: true,
  numero: 2,
  tipo: 'bien',
  esActivoFijo: false,
  esInventario: true,
  enPuenteDeInventario: false,
  conceptoId: 'concepto',
  esNotaDeCredito: false,
  costoCentavos: 100_00,
  ivaNoAcreditableCentavos: 0,
  ...cambios,
});

let marcas: MarcasEnMemoria;
let auditoria: AuditoriaEnMemoria;
let caso: CambiarMarcaDeInventario;
let avisados: string[];
let publicador: PublicadorEventosEnMemoria;
let fechaDeInicio: string | null;
const empresa = { fechaDeInicio: async () => fechaDeInicio };
const pedido = (esInventario: boolean, motivo = 'Era gasto') => ({
  lineaId: 'l1',
  documentoId: 'd1',
  esInventario,
  motivo,
});

beforeEach(() => {
  marcas = new MarcasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  avisados = [];
  publicador = new PublicadorEventosEnMemoria();
  fechaDeInicio = '2026-01-01';
  caso = new CambiarMarcaDeInventario({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    marcas,
    auditoria,
    publicadorEventos: publicador,
    reloj: new RelojFijo('2026-10-04'),
    empresa,
    avisos: { avisarPorMarcar: async (_operador, aviso) => void avisados.push(aviso.lineaId) },
  });
});

describe('cambiar la marca de inventario de una línea', () => {
  it('quita la marca y audita `corregir` en el libro con la línea antes y el motivo', async () => {
    marcas.lineas.set('l1', linea());

    await caso.ejecutar(operador, pedido(false, '  Era gasto  '));

    expect(marcas.lineas.get('l1')!.esInventario).toBe(false);
    expect(auditoria.entradas).toEqual([
      {
        recurso: 'libro-de-compras.documentos',
        registroId: 'd1',
        accion: 'corregir',
        anterior: { lineaId: 'l1', numeroDeLinea: 2, esInventario: true, enPuenteDeInventario: false },
        motivo: 'Era gasto',
      },
    ]);
  });

  it('vuelve a poner la marca a un bien que no es activo fijo', async () => {
    marcas.lineas.set('l1', linea({ esInventario: false }));

    await caso.ejecutar(operador, pedido(true));

    expect(marcas.lineas.get('l1')!.esInventario).toBe(true);
    expect(auditoria.acciones()).toEqual(['libro-de-compras.documentos:corregir']);
  });

  it('avisa antes de poner la marca y, si el aviso la rechaza, no cambia nada', async () => {
    marcas.lineas.set('l1', linea({ esInventario: false }));
    const veto = new Error('costeada');
    const vetado = new CambiarMarcaDeInventario({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      marcas,
      auditoria,
      publicadorEventos: publicador,
      reloj: new RelojFijo('2026-10-04'),
      empresa,
      avisos: {
        avisarPorMarcar: async () => {
          throw veto;
        },
      },
    });

    await caso.ejecutar(operador, pedido(true));
    marcas.lineas.set('l1', linea({ esInventario: false }));
    await expect(vetado.ejecutar(operador, pedido(true))).rejects.toBe(veto);

    expect(avisados).toEqual(['l1']);
    expect(marcas.lineas.get('l1')!.esInventario).toBe(false);
  });

  it('publica el cambio solo cuando el costo entra o sale del puente', async () => {
    marcas.lineas.set('l1', linea({ esInventario: true, enPuenteDeInventario: false }));
    await caso.ejecutar(operador, pedido(false));
    expect(publicador.publicados).toEqual([]);

    await caso.ejecutar(operador, pedido(true));
    await caso.ejecutar(operador, pedido(true));

    expect(publicador.publicados).toHaveLength(1);
    expect(publicador.publicados[0]).toMatchObject({
      nombre: 'libro-de-compras.marca_de_inventario_cambiada',
      datos: { haciaElPuente: true, costoCentavos: 100_00, fecha: '2026-10-04' },
    });
  });

  it('publica la causa, si estaba en el puente y la fecha de efecto', async () => {
    fechaDeInicio = '2027-01-01';
    marcas.lineas.set('l1', linea({ esInventario: true, enPuenteDeInventario: true }));

    await caso.ejecutar(operador, { ...pedido(false), causaDelDescarte: 'gasto' });

    expect(publicador.publicados[0]).toMatchObject({
      datos: { haciaElPuente: false, causaDelDescarte: 'gasto', estabaEnElPuente: true, fecha: '2027-01-01' },
    });
  });

  it('en una nota dice qué factura del libro corrige; si es del sistema anterior o es factura, nulo', async () => {
    const nota = { esNotaDeCredito: true, enPuenteDeInventario: true };
    for (const documentoAfectadoId of ['factura-1', null, undefined]) {
      marcas.lineas.set('l1', linea({ ...nota, documentoAfectadoId }));
      await caso.ejecutar(operador, pedido(false));
    }

    const enviados = publicador.publicados.map(
      (e) => (e.datos as { documentoAfectadoId: unknown }).documentoAfectadoId,
    );
    expect(enviados).toEqual(['factura-1', null, null]);
  });

  it('una línea fuera del puente publica solo si ya está en los saldos iniciales', async () => {
    marcas.lineas.set('l1', linea({ esInventario: true, enPuenteDeInventario: false }));
    await caso.ejecutar(operador, { ...pedido(false), causaDelDescarte: 'gasto' });
    expect(publicador.publicados).toEqual([]);

    marcas.lineas.set('l1', linea({ esInventario: true, enPuenteDeInventario: false }));
    await caso.ejecutar(operador, { ...pedido(false), causaDelDescarte: 'saldos_iniciales' });

    expect(publicador.publicados[0]).toMatchObject({
      datos: { causaDelDescarte: 'saldos_iniciales', estabaEnElPuente: false, fecha: '2026-10-04' },
    });
  });

  it('quitar la marca no avisa', async () => {
    marcas.lineas.set('l1', linea({ esInventario: true }));

    await caso.ejecutar(operador, pedido(false));

    expect(avisados).toEqual([]);
  });

  it('sin cambio real no escribe ni audita', async () => {
    marcas.lineas.set('l1', linea({ esInventario: false }));

    await caso.ejecutar(operador, pedido(false));

    expect(marcas.cambios).toEqual([]);
    expect(auditoria.entradas).toEqual([]);
  });

  it('rechaza un documento anulado, un servicio, una línea de activo fijo y una línea que no existe', async () => {
    marcas.lineas.set('l1', linea({ documentoVigente: false }));
    await expect(caso.ejecutar(operador, pedido(false))).rejects.toBeInstanceOf(DocumentoYaAnulado);

    marcas.lineas.set('l1', linea({ esInventario: false, tipo: 'servicio' }));
    await expect(caso.ejecutar(operador, pedido(true))).rejects.toBeInstanceOf(InventarioNoEsBien);

    marcas.lineas.set('l1', linea({ esInventario: false, esActivoFijo: true }));
    await expect(caso.ejecutar(operador, pedido(true))).rejects.toBeInstanceOf(LineaConDosDestinosDelCosto);

    await expect(caso.ejecutar(operador, { ...pedido(false), lineaId: 'otra' })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
    expect(auditoria.entradas).toEqual([]);
  });

  it('exige el motivo', async () => {
    marcas.lineas.set('l1', linea());

    await expect(caso.ejecutar(operador, pedido(false, '  '))).rejects.toBeInstanceOf(MotivoDeMarcaFaltante);
  });
});
