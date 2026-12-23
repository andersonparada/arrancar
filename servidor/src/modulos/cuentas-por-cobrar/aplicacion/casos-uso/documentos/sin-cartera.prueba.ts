import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { PendienteSinCartera } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import { CondicionesEnMemoria, DocumentosEnMemoria, PlazoFijo } from '../../../pruebas/dobles-de-cartera.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import type { LibroSinCartera, PedidoDeBaja } from '../../puertos/puertos-sin-cartera.js';
import { IngresarSinAuxiliar } from './ingresar-sin-auxiliar.js';

const operador = operadorDePrueba();

const pendiente = (cambios: Partial<PendienteSinCartera> = {}): PendienteSinCartera => ({
  documentoId: crypto.randomUUID(),
  clase: 'por_cobrar_sin_cartera',
  tipo: 'factura',
  serie: 'A',
  numero: '1',
  clienteId: crypto.randomUUID(),
  clienteNombre: 'Cliente',
  fechaEmision: '2026-01-10',
  totalCentavos: 11200,
  saldoCentavos: 10000,
  impedimento: null,
  ...cambios,
});

class LibroEnMemoria implements LibroSinCartera {
  bajas: PedidoDeBaja[] = [];
  lista: PendienteSinCartera[] = [];

  async pendientes(): Promise<PendienteSinCartera[]> {
    return this.lista;
  }

  async darDeBaja(_operador: unknown, pedido: PedidoDeBaja): Promise<PendienteSinCartera> {
    this.bajas.push(pedido);
    return this.lista.find((p) => p.documentoId === pedido.documentoId && p.clase === pedido.clase)!;
  }
}

let libro: LibroEnMemoria;
let documentos: DocumentosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let ingresar: IngresarSinAuxiliar;

beforeEach(() => {
  libro = new LibroEnMemoria();
  documentos = new DocumentosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  ingresar = new IngresarSinAuxiliar({
    guardia: guardiaDePrueba(new UnidadDeTrabajoEnMemoria()),
    libro,
    documentos,
    condiciones: new CondicionesEnMemoria(),
    plazo: new PlazoFijo(1),
    auditoria,
    reloj: new RelojFijo('2026-03-01'),
  });
});

const elegir = ({ documentoId, clase }: PendienteSinCartera) => ({ documentoId, clase });

describe('IngresarSinAuxiliar', () => {
  it('crea el cargo por el saldo, con vencimiento, y lo audita; la baja lleva el id del documento de la cartera', async () => {
    libro.lista = [pendiente()];

    await ingresar.ejecutar(operador, { documentos: libro.lista.map(elegir) });

    const [cargo] = documentos.lista;
    expect(cargo).toMatchObject({ origen: 'sin_auxiliar', clase: 'cargo', totalCentavos: 10000 });
    expect(cargo!.vencimiento).not.toBeNull();
    expect(libro.bajas[0]).toMatchObject({ referenciaEnDestinoId: cargo!.id, fecha: '2026-03-01' });
    expect(auditoria.entradas[0]).toMatchObject({ accion: 'crear', recurso: 'cuentas-por-cobrar.documentos' });
  });

  it('el saldo a favor entra como abono sin vencimiento', async () => {
    libro.lista = [pendiente({ clase: 'saldo_a_favor_sin_cartera', saldoCentavos: 500 })];

    await ingresar.ejecutar(operador, { documentos: libro.lista.map(elegir) });

    expect(documentos.lista[0]).toMatchObject({ clase: 'abono', vencimiento: null, totalCentavos: 500 });
  });
});
