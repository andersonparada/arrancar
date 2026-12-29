import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Lote } from '../../../dominio/lote.js';
import { POR_ANIMAL } from '../../../dominio/manejo-de-lote.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import { LotesEnMemoria, PertenenciasEnMemoria } from '../../../pruebas/dobles-de-lotes.js';
import { MovimientosEnMemoria } from '../../../pruebas/dobles-de-movimientos.js';
import { RegistrosDiariosEnMemoria } from '../../../pruebas/dobles-de-registros-diarios.js';
import type { SolicitudDeRegistroDiario } from '../../dto/registro-diario.dto.js';
import type { SalidasDeLote } from '../bajas/salidas-de-lote.js';
import { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';
import { RegistrarEntradaDeCabezas } from '../movimientos-de-lote/registrar-entrada.js';
import { AnularMovimientoDeLote } from '../movimientos-de-lote/anular-movimiento.js';
import { AnularRegistroDiario } from './anular-registro-diario.js';
import type { DependenciasDeRegistrosDiarios } from './dependencias-de-registros-diarios.js';
import { RegistrarRegistroDiario } from './registrar-registro-diario.js';

const operador = operadorDePrueba();

async function escenario({ categoria = 'gallina', sinPermiso = '' } = {}) {
  const lotes = new LotesEnMemoria(new PertenenciasEnMemoria());
  const movimientos = new MovimientosEnMemoria();
  const registros = new RegistrosDiariosEnMemoria();
  movimientos.usuarioId = registros.usuarioId = operador.usuarioId;
  const auditoria = new AuditoriaEnMemoria();
  const dependencias: DependenciasDeRegistrosDiarios = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    lotes,
    movimientos,
    registros,
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
    configuracion: new ConfiguracionDeGanaderiaFija(),
    retiros: { deCarne: async () => null, deHuevos: async () => null, tratamientosPosteriores: async () => [] },
    cierre: new RevisorDelCierre({ fechaVigente: async () => null }),
    salidas: {} as SalidasDeLote,
    suministros: { listar: async () => [] },
    permisos: { tiene: async (_, permiso) => permiso !== sinPermiso },
  };
  const lote = Lote.crear(Identificador.nuevo(), {
    ...POR_ANIMAL,
    manejo: 'por_cabezas',
    codigo: 'G1',
    nombre: 'Gallinero 1',
    localidadId: 'finca',
    especie: 'ave',
    finalidad: 'postura',
    fechaDeInicio: '2026-01-01',
    pesoMetaKg: null,
    gdpMetaKg: null,
    fechaObjetivo: null,
    observaciones: null,
  });
  await lotes.agregar(lote);
  const loteId = lote.id.valor;
  const entrada = { tipo: 'alta_inicial' as const, fecha: '2026-02-01', categoria, cabezas: 20 };
  await new RegistrarEntradaDeCabezas(dependencias).ejecutar(operador, {
    loteId,
    solicitud: { ...entrada, pesoTotalKg: null, detalle: null, claveDeCaptura: 'entrada' },
  });
  const registrar = (cambios: Partial<SolicitudDeRegistroDiario> = {}) =>
    new RegistrarRegistroDiario(dependencias).ejecutar(operador, { loteId, solicitud: { ...captura, ...cambios } });
  return { dependencias, lote, loteId, registrar, auditoria, movimientos };
}

const captura: SolicitudDeRegistroDiario = {
  fecha: '2026-02-02',
  huevosBuenos: 15,
  huevosSucios: null,
  huevosRotos: 0,
  alimentoKg: '2.50',
  observaciones: null,
  muertes: 1,
  descartes: 0,
  categoria: null,
  causa: null,
  detalleDeCausa: null,
  claveDeCaptura: 'primera',
  corrigeA: null,
};

describe('anotar el registro del día', () => {
  it('guarda lo propio y anota las muertes en el libro con la misma clave', async () => {
    const { registrar, movimientos } = await escenario();

    const { registro, repetido } = await registrar();

    expect(registro).toMatchObject({ huevosBuenos: 15, huevosSucios: null, muertes: 1, descartes: 0 });
    expect(repetido).toBe(false);
    expect(await movimientos.porClave('primera')).toHaveLength(1);
  });

  it('el reintento igual devuelve lo guardado; con otro dato se rechaza', async () => {
    const { registrar, movimientos } = await escenario();
    const primero = await registrar();

    const repetido = await registrar({ alimentoKg: '2.5' });

    expect(repetido).toMatchObject({ repetido: true, registro: { id: primero.registro.id } });
    expect(await movimientos.porClave('primera')).toHaveLength(1);
    for (const cambio of [{ huevosBuenos: 16 }, { muertes: 2 }, { descartes: 1 }])
      await expect(registrar(cambio)).rejects.toMatchObject({ codigo: 'clave_de_captura_reutilizada' });
  });

  it('corregir anula el anterior y no toca las cabezas', async () => {
    const { registrar, auditoria, movimientos } = await escenario();
    const primero = (await registrar()).registro;
    const cambios = { huevosBuenos: 18, muertes: 0, claveDeCaptura: 'segunda', corrigeA: primero.id };

    const corregido = await registrar(cambios);

    expect(corregido.registro).toMatchObject({ huevosBuenos: 18, muertes: 0 });
    expect(auditoria.entradas.at(-1)).toMatchObject({ accion: 'anular', recurso: 'ganaderia.registros-diarios' });
    expect(await movimientos.porClave('primera')).toHaveLength(1);
    expect(await registrar(cambios)).toMatchObject({ repetido: true });
  });

  it('las pollitas no ponen: avisa cuántas hay que pasar a gallinas; el alimento sí se anota', async () => {
    const { registrar } = await escenario({ categoria: 'pollita' });

    await expect(registrar()).rejects.toMatchObject({ codigo: 'lote_sin_ponedoras', detalles: { pollitas: 20 } });
    const soloAlimento = { huevosBuenos: null, huevosRotos: null, muertes: 0 };
    expect((await registrar(soloAlimento)).registro).toMatchObject({ alimentoKg: '2.50' });
  });

  it('solo muertes no es un registro', async () => {
    const { registrar } = await escenario();

    const sinDatos = { huevosBuenos: null, huevosRotos: null, alimentoKg: null };

    await expect(registrar(sinDatos)).rejects.toMatchObject({ codigo: 'registro_diario_invalido' });
  });

  it('sin el permiso de muertes no se anotan junto con los huevos', async () => {
    const { registrar } = await escenario({ sinPermiso: 'ganaderia.muertes.crear' });

    await expect(registrar()).rejects.toMatchObject({ codigo: 'sin_permiso' });
    expect((await registrar({ muertes: 0 })).registro).toMatchObject({ muertes: 0 });
  });
});

describe('anular el registro del día', () => {
  it('queda en la auditoría como estaba, no anula las muertes y no se anula dos veces', async () => {
    const { registrar, dependencias, auditoria, movimientos } = await escenario();
    const { registro } = await registrar();
    const pedido = { registroId: registro.id, solicitud: { motivo: 'Era otro gallinero' } };
    const anular = new AnularRegistroDiario(dependencias);

    const anulado = await anular.ejecutar(operador, pedido);

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Era otro gallinero' });
    expect(auditoria.entradas.at(-1)).toMatchObject({ anterior: { estado: 'vigente', muertes: 1 } });
    expect((await movimientos.porClave('primera'))[0]!.movimiento.instantanea().estado).toBe('vigente');
    await expect(anular.ejecutar(operador, pedido)).rejects.toMatchObject({ codigo: 'cambio_sin_efecto' });
  });
});

describe('restos del registro del día', () => {
  it('corregir el mismo día conserva la finca aunque el lote ya esté en otra', async () => {
    const { registrar, lote } = await escenario();
    const primero = (await registrar({ muertes: 0 })).registro;
    lote.cambiarDeFinca('otra-finca');

    const corregido = await registrar({ muertes: 0, claveDeCaptura: 'segunda', corrigeA: primero.id });

    expect(corregido.registro.localidadId).toBe('finca');
  });

  it('el reintento con otra categoría se rechaza', async () => {
    const { registrar } = await escenario();
    await registrar({ categoria: 'gallina' });

    await expect(registrar({ categoria: 'gallo' })).rejects.toMatchObject({ codigo: 'clave_de_captura_reutilizada' });
  });

  it('las muertes ya anuladas en el libro no se muestran en el registro', async () => {
    const { registrar, movimientos, dependencias, loteId } = await escenario();
    const { registro } = await registrar();
    const [muerte] = await movimientos.porClave('primera');
    await new AnularMovimientoDeLote(dependencias).ejecutar(operador, {
      movimientoId: muerte!.movimiento.id.valor,
      solicitud: { motivo: 'No murió ninguna' },
    });

    const anulado = await new AnularRegistroDiario(dependencias).ejecutar(operador, {
      registroId: registro.id,
      solicitud: { motivo: 'Era otro gallinero' },
    });
    expect((await movimientos.delLote(loteId)).some((m) => m.instantanea().estado === 'anulado')).toBe(true);
    expect(anulado).toMatchObject({ muertes: 0 });
  });

  it('no se anula la entrada de las gallinas que tienen huevos anotados', async () => {
    const { registrar, movimientos, dependencias } = await escenario();
    await registrar({ muertes: 0 });
    const [entrada] = await movimientos.porClave('entrada');

    const anular = new AnularMovimientoDeLote(dependencias).ejecutar(operador, {
      movimientoId: entrada!.movimiento.id.valor,
      solicitud: { motivo: 'Me equivoqué' },
    });

    await expect(anular).rejects.toMatchObject({ codigo: 'lote_sin_ponedoras' });
  });
});
