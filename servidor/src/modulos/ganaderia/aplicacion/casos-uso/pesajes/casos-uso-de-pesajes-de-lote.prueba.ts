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
import { PesajeDeLoteInvalido } from '../../../dominio/errores-de-pesajes.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { Lote } from '../../../dominio/lote.js';
import { LotesEnMemoria, PertenenciasEnMemoria } from '../../../pruebas/dobles-de-lotes.js';
import { PesajesDeLoteEnMemoria } from '../../../pruebas/dobles-de-pesajes.js';
import { PesajeDeLoteYaRegistrado } from '../../errores-de-pesajes.js';
import type { SolicitudDePesajeDeLote } from '../../dto/pesaje.dto.js';
import type { DependenciasDePesajesDeLote } from './dependencias-de-pesajes.js';
import { EditarPesajeDeLote } from './editar-pesaje-de-lote.js';
import { EliminarPesajeDeLote } from './eliminar-pesaje-de-lote.js';
import { HistorialDePesosDelLote } from './historial-de-pesos-del-lote.js';
import { RegistrarPesajeDeLote } from './registrar-pesaje-de-lote.js';

const operador = operadorDePrueba();

async function escenario() {
  const pertenencias = new PertenenciasEnMemoria();
  const lotes = new LotesEnMemoria(pertenencias);
  const lote = Lote.crear(Identificador.desde(operador.empresaId), {
    codigo: 'L-1',
    nombre: 'Levante 1',
    localidadId: 'finca',
    especie: 'bovino',
    finalidad: 'levante',
    fechaDeInicio: '2026-09-01',
    pesoMetaKg: '450',
    gdpMetaKg: '0.9',
    fechaObjetivo: null,
    observaciones: null,
  });
  await lotes.agregar(lote);
  for (let n = 1; n <= 100; n++) pertenencias.poner({ id: `a${n}`, loteId: lote.id.valor, desdeEnLote: '2026-09-01' });
  const pesajes = new PesajesDeLoteEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias: DependenciasDePesajesDeLote = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: pesajes,
    consultas: pesajes,
    lotes,
    movimientos: {} as DependenciasDePesajesDeLote['movimientos'],
    pertenencias,
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
  };
  return {
    lote,
    loteId: lote.id.valor,
    pertenencias,
    lotes,
    auditoria,
    registrar: new RegistrarPesajeDeLote(dependencias),
    editar: new EditarPesajeDeLote(dependencias),
    eliminar: new EliminarPesajeDeLote(dependencias),
    historial: new HistorialDePesosDelLote(dependencias),
  };
}

const solicitud = (cambios: Partial<SolicitudDePesajeDeLote> = {}): SolicitudDePesajeDeLote => ({
  fecha: '2026-10-01',
  cabezasPesadas: 40,
  pesoTotalKg: '12000',
  observaciones: null,
  ...cambios,
});

let e: Awaited<ReturnType<typeof escenario>>;

beforeEach(async () => {
  e = await escenario();
});

describe('registrar el pesaje de un lote', () => {
  it('guarda las cabezas pesadas y calcula el promedio sobre ellas (todas o una muestra)', async () => {
    const todas = await e.registrar.ejecutar(operador, e.loteId, solicitud());
    const muestra = await e.registrar.ejecutar(
      operador,
      e.loteId,
      solicitud({ fecha: '2026-10-08', cabezasPesadas: 100, pesoTotalKg: '200' }),
    );

    expect(todas).toMatchObject({ cabezasPesadas: 40, pesoPromedioKg: 300 });
    expect(muestra).toMatchObject({ cabezasPesadas: 100, pesoPromedioKg: 2 });
  });

  it('un pesaje por lote y día', async () => {
    await e.registrar.ejecutar(operador, e.loteId, solicitud());

    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ pesoTotalKg: '13000' }))).rejects.toThrow(
      PesajeDeLoteYaRegistrado,
    );
  });

  it('rechaza un lote que no se ve, datos inválidos, fechas imposibles y un lote cerrado', async () => {
    await expect(e.registrar.ejecutar(operador, Identificador.nuevo().valor, solicitud())).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ cabezasPesadas: 0 }))).rejects.toThrow(
      PesajeDeLoteInvalido,
    );
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ fecha: '2026-12-02' }))).rejects.toThrow(
      FechaFutura,
    );
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ fecha: '2026-08-31' }))).rejects.toThrow(
      PesajeDeLoteInvalido,
    );
    e.lote.cerrar('2026-11-30', { primeraEntrada: null, ultimaSalida: null, primerTraslado: null });
    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud())).rejects.toThrow(LoteCerrado);
  });
});

describe('no se pesan más cabezas que las que había ese día', () => {
  it('rechaza al registrar y al corregir, con la cifra y el campo de las cabezas', async () => {
    const demasiadas = e.registrar.ejecutar(operador, e.loteId, solicitud({ cabezasPesadas: 101 }));

    await expect(demasiadas).rejects.toMatchObject({
      message: expect.stringContaining('tenía 100 cabezas: no se pueden pesar 101'),
      detalles: { campo: 'cabezasPesadas' },
    });
    const { id } = await e.registrar.ejecutar(operador, e.loteId, solicitud({ cabezasPesadas: 100 }));
    await expect(e.editar.ejecutar(operador, id, solicitud({ cabezasPesadas: 101 }))).rejects.toThrow(
      PesajeDeLoteInvalido,
    );
  });

  it('cuenta las de ese día y no las de hoy', async () => {
    e.pertenencias.poner({ id: 'tarde', loteId: e.loteId, desdeEnLote: '2026-11-01' });

    await expect(e.registrar.ejecutar(operador, e.loteId, solicitud({ cabezasPesadas: 101 }))).rejects.toThrow(
      'tenía 100 cabezas',
    );
  });

  it('si no se ven todas las fincas, guarda y avisa', async () => {
    e.pertenencias.veTodasLasFincas = false;

    const pesaje = await e.registrar.ejecutar(operador, e.loteId, solicitud({ cabezasPesadas: 101 }));

    expect(pesaje.aviso).toContain('el lote tenía 100 cabezas');
  });
});

describe('corregir y eliminar', () => {
  it('corrige con auditoría de cómo estaba y rechaza el cambio sin efecto', async () => {
    const { id } = await e.registrar.ejecutar(operador, e.loteId, solicitud());

    const corregido = await e.editar.ejecutar(operador, id, solicitud({ cabezasPesadas: 38 }));

    expect(corregido.cabezasPesadas).toBe(38);
    expect(e.auditoria.acciones()).toEqual(['ganaderia.pesajes:corregir']);
    await expect(e.editar.ejecutar(operador, id, solicitud({ cabezasPesadas: 38 }))).rejects.toThrow(CambioSinEfecto);
  });

  it('eliminar deja la auditoría', async () => {
    const { id } = await e.registrar.ejecutar(operador, e.loteId, solicitud());

    await e.eliminar.ejecutar(operador, id);

    expect(e.auditoria.acciones()).toEqual(['ganaderia.pesajes:eliminar']);
    await expect(e.eliminar.ejecutar(operador, id)).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('el avance del plan de levante', () => {
  it('da la ganancia de cada pesaje, la reciente y cuándo llegaría a la meta de peso', async () => {
    await e.registrar.ejecutar(operador, e.loteId, solicitud({ fecha: '2026-10-01', pesoTotalKg: '12000' }));
    await e.registrar.ejecutar(operador, e.loteId, solicitud({ fecha: '2026-10-31', pesoTotalKg: '13200' }));

    const historial = await e.historial.ejecutar(operador, e.loteId);

    expect(historial.pesajes.map((p) => p.gananciaDiariaKg)).toEqual([null, 1]);
    expect(historial).toMatchObject({ gananciaRecienteKg: 1, pesoMetaKg: '450' });
    expect(historial.proyeccion).toEqual({ dias: 120, fecha: '2027-02-28' });
  });

  it('sin pesajes no hay proyección', async () => {
    expect(await e.historial.ejecutar(operador, e.loteId)).toMatchObject({ pesajes: [], proyeccion: null });
  });
});
