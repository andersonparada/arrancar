import { describe, expect, it } from 'vitest';
import {
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  AuditoriaEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Lote } from '../../../dominio/lote.js';
import { POR_ANIMAL } from '../../../dominio/manejo-de-lote.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import { LotesEnMemoria, PertenenciasEnMemoria } from '../../../pruebas/dobles-de-lotes.js';
import { MovimientosEnMemoria } from '../../../pruebas/dobles-de-movimientos.js';
import type { SalidaDeCabezas, SalidasDeLote } from '../bajas/salidas-de-lote.js';
import { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';
import { AnularMovimientoDeLote } from './anular-movimiento.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { RegistrarEntradaDeCabezas } from './registrar-entrada.js';
import { RegistrarMuertes } from './registrar-muertes.js';

const operador = operadorDePrueba();

async function escenario() {
  const lotes = new LotesEnMemoria(new PertenenciasEnMemoria());
  const movimientos = new MovimientosEnMemoria();
  movimientos.usuarioId = operador.usuarioId;
  const auditoria = new AuditoriaEnMemoria();
  const bajas: SalidaDeCabezas[] = [];
  const dependencias: DependenciasDeMovimientos = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    lotes,
    movimientos,
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
    configuracion: new ConfiguracionDeGanaderiaFija(),
    retiros: { deCarne: async () => null, deHuevos: async () => null, tratamientosPosteriores: async () => [] },
    cierre: new RevisorDelCierre({ fechaVigente: async () => null }),
    salidas: {
      registrar: async (_: unknown, salida: SalidaDeCabezas) => bajas.push(salida),
    } as unknown as SalidasDeLote,
  };
  const lote = Lote.crear(Identificador.nuevo(), {
    ...POR_ANIMAL,
    manejo: 'por_cabezas',
    codigo: 'G1',
    nombre: 'Galera 1',
    localidadId: 'finca',
    especie: 'ave',
    finalidad: 'engorde',
    fechaDeInicio: '2026-01-01',
    pesoMetaKg: null,
    gdpMetaKg: null,
    fechaObjetivo: null,
    observaciones: null,
  });
  await lotes.agregar(lote);
  const loteId = lote.id.valor;
  await new RegistrarEntradaDeCabezas(dependencias).ejecutar(operador, {
    loteId,
    solicitud: {
      tipo: 'alta_inicial',
      fecha: '2026-02-01',
      categoria: 'gallina',
      cabezas: 20,
      pesoTotalKg: null,
      detalle: null,
      claveDeCaptura: 'entrada',
    },
  });
  return { dependencias, loteId, bajas, auditoria };
}

const muertes = (cambios: { muertes: number; descartes?: number; causa?: 'enfermedad'; clave?: string }) => ({
  fecha: '2026-02-02',
  categoria: null,
  muertes: cambios.muertes,
  descartes: cambios.descartes ?? 0,
  causa: cambios.causa ?? null,
  detalleDeCausa: null,
  claveDeCaptura: cambios.clave ?? 'captura',
});

describe('muertes del día', () => {
  it('sin causa hasta el tope; pasado, pide la causa de toda la captura', async () => {
    const { dependencias, loteId } = await escenario();
    const registrar = new RegistrarMuertes(dependencias);

    await expect(registrar.ejecutar(operador, { loteId, solicitud: muertes({ muertes: 4 }) })).rejects.toThrow(
      'hasta 3',
    );
    const libro = await registrar.ejecutar(operador, { loteId, solicitud: muertes({ muertes: 2, descartes: 1 }) });

    expect(libro.saldos).toEqual([{ categoria: 'gallina', cabezas: 17 }]);
  });

  it('con causa salen como bajas y los descartes van aparte, con eutanasia', async () => {
    const { dependencias, loteId, bajas } = await escenario();
    const solicitud = muertes({ muertes: 4, descartes: 2, causa: 'enfermedad' });

    await new RegistrarMuertes(dependencias).ejecutar(operador, { loteId, solicitud });

    expect(bajas.map((b) => [b.causa, b.cabezas, b.renglon])).toEqual([
      ['enfermedad', 4, 1],
      ['eutanasia', 2, 2],
    ]);
  });

  it('repetir la captura no anota dos veces; la misma clave con otra cifra se rechaza', async () => {
    const { dependencias, loteId } = await escenario();
    const registrar = new RegistrarMuertes(dependencias);
    await registrar.ejecutar(operador, { loteId, solicitud: muertes({ muertes: 1 }) });

    const repetida = await registrar.ejecutar(operador, { loteId, solicitud: muertes({ muertes: 1 }) });

    expect(repetida.saldos).toEqual([{ categoria: 'gallina', cabezas: 19 }]);
    await expect(registrar.ejecutar(operador, { loteId, solicitud: muertes({ muertes: 2 }) })).rejects.toThrow(
      'clave de captura',
    );
  });

  it('anular deja en la auditoría la anotación como estaba', async () => {
    const { dependencias, loteId, auditoria } = await escenario();
    const libro = await new RegistrarMuertes(dependencias).ejecutar(operador, {
      loteId,
      solicitud: muertes({ muertes: 1 }),
    });
    const movimientoId = libro.movimientos.find((m) => m.tipo === 'muerte')!.id;

    const anulado = await new AnularMovimientoDeLote(dependencias).ejecutar(operador, {
      movimientoId,
      solicitud: { motivo: 'Anotada por error' },
    });

    expect(anulado.saldos).toEqual([{ categoria: 'gallina', cabezas: 20 }]);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'ganaderia.lotes', accion: 'anular', registroId: movimientoId }),
    ]);
  });
});
