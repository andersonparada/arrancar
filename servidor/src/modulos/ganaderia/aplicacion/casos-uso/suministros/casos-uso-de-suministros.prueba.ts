import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { LoteCerrado } from '../../../dominio/errores-de-lotes.js';
import { SuministroInvalido } from '../../../dominio/errores-de-suministros.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { Lote } from '../../../dominio/lote.js';
import { InventarioEnMemoria } from '../../../pruebas/dobles-de-inventario.js';
import { LotesEnMemoria, PertenenciasEnMemoria } from '../../../pruebas/dobles-de-lotes.js';
import { SuministrosEnMemoria } from '../../../pruebas/dobles-de-suministros.js';
import type { SolicitudDeSuministro } from '../../dto/suministro.dto.js';
import { AnularSuministro } from './anular-suministro.js';
import { ListarSuministros } from './consultar-suministros.js';
import type { DependenciasDeSuministros } from './dependencias-de-suministros.js';
import { RegistrarSuministro } from './registrar-suministro.js';

const operador = operadorDePrueba();
const BODEGA = Identificador.nuevo().valor;
const ARTICULO = Identificador.nuevo().valor;

async function escenario() {
  const lotes = new LotesEnMemoria(new PertenenciasEnMemoria());
  const lote = Lote.crear(Identificador.desde(operador.empresaId), {
    codigo: 'L-1',
    nombre: 'Engorde 1',
    localidadId: 'finca',
    especie: 'bovino',
    finalidad: 'engorde',
    fechaDeInicio: '2026-09-01',
    pesoMetaKg: null,
    gdpMetaKg: null,
    fechaObjetivo: null,
    observaciones: null,
  });
  await lotes.agregar(lote);
  const suministros = new SuministrosEnMemoria();
  const inventario = new InventarioEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias: DependenciasDeSuministros = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: suministros,
    consultas: suministros,
    lotes,
    inventario,
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
  };
  return {
    lote,
    loteId: lote.id.valor,
    suministros,
    inventario,
    auditoria,
    registrar: new RegistrarSuministro(dependencias),
    anular: new AnularSuministro(dependencias),
    listar: new ListarSuministros(dependencias),
  };
}

const solicitud = (cambios: Partial<SolicitudDeSuministro> = {}): SolicitudDeSuministro => ({
  fecha: '2026-11-20',
  articuloId: ARTICULO,
  bodegaId: BODEGA,
  cantidad: '12',
  kilos: '552',
  conceptoDeGastoId: null,
  observaciones: null,
  ...cambios,
});

let e: Awaited<ReturnType<typeof escenario>>;

beforeEach(async () => {
  e = await escenario();
});

describe('dar alimento a un lote', () => {
  it('descarga el artículo de la bodega, con el suministro como referencia, y guarda la salida', async () => {
    const suministro = await e.registrar.ejecutar(operador, e.loteId, solicitud({ conceptoDeGastoId: 'concepto' }));

    expect(e.inventario.salidas).toHaveLength(1);
    expect(e.inventario.salidas[0]).toMatchObject({
      origenId: suministro.id,
      bodegaId: BODEGA,
      articuloId: ARTICULO,
      cantidad: '12',
      conceptoDeGastoId: 'concepto',
      localidadId: 'finca',
      fecha: '2026-11-20',
    });
    expect(suministro).toMatchObject({
      estado: 'vigente',
      kilos: '552',
      documentoDeInventarioId: e.inventario.salidas[0]!.documentoId,
    });
  });

  it('rechaza un lote que no se ve, datos inválidos, fechas imposibles y un lote cerrado, sin tocar el inventario', async () => {
    await expect(e.registrar.ejecutar(operador, Identificador.nuevo().valor, solicitud())).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ cantidad: '0' }))).rejects.toThrow(
      SuministroInvalido,
    );
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ fecha: '2026-12-02' }))).rejects.toThrow(
      FechaFutura,
    );
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ fecha: '2026-08-31' }))).rejects.toThrow(
      SuministroInvalido,
    );
    e.lote.cerrar('2026-11-30', { primeraEntrada: null, ultimaSalida: null, primerTraslado: null });
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud())).rejects.toThrow(LoteCerrado);
    expect(e.inventario.salidas).toEqual([]);
    expect(e.suministros.cantidad).toBe(0);
  });

  it('pasa a Inventarios el lote del que sale el alimento', async () => {
    await e.registrar.ejecutar(operador, e.loteId, solicitud({ loteId: 'lote-de-inventario' }));

    expect(e.inventario.salidas[0]).toMatchObject({ loteId: 'lote-de-inventario' });
  });

  it('si Inventarios rechaza la salida, el error pasa y no queda el suministro', async () => {
    e.inventario.fallar = new Error('Sin existencia');

    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud())).rejects.toThrow('Sin existencia');
    expect(e.suministros.cantidad).toBe(0);
  });
});

describe('anular un suministro', () => {
  it('anula también su salida de bodega y deja la auditoría con cómo estaba', async () => {
    const { id } = await e.registrar.ejecutar(operador, e.loteId, solicitud());

    const anulado = await e.anular.ejecutar(operador, {
      suministroId: id,
      solicitud: { motivo: 'Se dio a otro lote' },
    });

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se dio a otro lote' });
    expect(e.inventario.anuladas).toEqual([{ origenId: id, motivo: 'Se dio a otro lote' }]);
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.suministros', accion: 'anular', registroId: id, anterior: { estado: 'vigente' } },
    ]);
  });

  it('no se anula dos veces ni uno que no existe', async () => {
    const { id } = await e.registrar.ejecutar(operador, e.loteId, solicitud());
    await e.anular.ejecutar(operador, { suministroId: id, solicitud: { motivo: 'Error de captura' } });

    await expect(
      e.anular.ejecutar(operador, { suministroId: id, solicitud: { motivo: 'Error de captura' } }),
    ).rejects.toThrow(CambioSinEfecto);
    await expect(
      e.anular.ejecutar(operador, { suministroId: Identificador.nuevo().valor, solicitud: { motivo: 'Error' } }),
    ).rejects.toThrow(RecursoNoEncontrado);
    expect(e.inventario.anuladas).toHaveLength(1);
  });
});

describe('listar', () => {
  it('filtra por lote', async () => {
    await e.registrar.ejecutar(operador, e.loteId, solicitud());

    expect(await e.listar.ejecutar(operador, { loteId: e.loteId })).toHaveLength(1);
    expect(await e.listar.ejecutar(operador, { loteId: Identificador.nuevo().valor })).toHaveLength(0);
  });
});
