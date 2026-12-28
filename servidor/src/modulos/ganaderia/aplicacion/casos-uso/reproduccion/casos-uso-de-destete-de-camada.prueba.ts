import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Lote, type DatosDeLote } from '../../../dominio/lote.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { escenario, operador } from '../../../pruebas/escenario-de-reproduccion.js';
import type { SolicitudDeDesteteDeCamada } from '../../dto/destete-de-camada.dto.js';
import { AnularDesteteDeCamada } from './anular-destete-de-camada.js';
import { RegistrarCamada } from './registrar-camada.js';
import { RegistrarDesteteDeCamada } from './registrar-destete-de-camada.js';

let e: Awaited<ReturnType<typeof escenario>>;
let lote: Lote;
let partoId: string;
let destetar: RegistrarDesteteDeCamada;

const destete = (cambios: Partial<SolicitudDeDesteteDeCamada> = {}): SolicitudDeDesteteDeCamada => ({
  partoId,
  fecha: '2026-09-20',
  cabezas: 10,
  pesoTotalKg: '62',
  sinDestetados: null,
  loteDeOrigenId: null,
  loteDeDestinoId: null,
  claveDeCaptura: 'destete-1',
  ...cambios,
});

const loteDePrueba = (cambios: Partial<DatosDeLote> = {}) =>
  Lote.crear(Identificador.desde(operador.empresaId), {
    codigo: 'MAT-1',
    nombre: 'Maternidad',
    especie: 'porcino',
    localidadId: 'finca',
    finalidad: 'cria',
    fechaDeInicio: '2026-09-01',
    manejo: 'por_cabezas',
    pesoMetaKg: null,
    gdpMetaKg: null,
    fechaObjetivo: null,
    observaciones: null,
    ...cambios,
  });

beforeEach(async () => {
  e = await escenario();
  const { configuracion, lotes } = e.dependencias;
  (configuracion as unknown as { habilitadas: string[] }).habilitadas = ['bovino', 'porcino'];
  const datos = { especie: 'porcino', categoria: 'primeriza', proposito: 'cria' } as const;
  const madreId = (await e.alta.ejecutar(operador, altaDePrueba('C-1', datos))).animal.id;
  lote = loteDePrueba();
  await lotes.agregar(lote);
  e.movimientos.usuarioId = operador.usuarioId;
  e.destetes.registradoPor = operador.usuarioId;
  const camada = await new RegistrarCamada(e.dependencias).ejecutar(operador, {
    ...{ madreId, fecha: '2026-09-20', tipo: 'normal', criasVivas: 12, criasMuertas: 0, criasMomificadas: 0 },
    ...{ pesoTotalKg: null, loteId: lote.id.valor, servicioId: null, claveDeCaptura: 'camada-1' },
  });
  partoId = camada.parto.id;
  destetar = new RegistrarDesteteDeCamada(e.dependencias);
});

const saldo = async () =>
  (await e.movimientos.delLote(lote.id.valor))
    .map((m) => m.instantanea())
    .filter((m) => m.estado === 'vigente')
    .map((m) => [m.tipo, m.categoria, m.cabezas]);

describe('destetar la camada', () => {
  it('pasa los lechones a destetados una sola vez', async () => {
    const primero = await destetar.ejecutar(operador, destete());
    const otraVez = await destetar.ejecutar(operador, destete());

    expect([primero.repetido, otraVez.repetido, primero.nacidosVivos]).toEqual([false, true, 12]);
    expect(await saldo()).toEqual([
      ['nacimiento', 'lechon', 12],
      ['paso_salida', 'lechon', 10],
      ['paso_entrada', 'destetado', 10],
    ]);
    await expect(destetar.ejecutar(operador, destete({ claveDeCaptura: 'otra' }))).rejects.toMatchObject({
      codigo: 'camada_destetada',
    });
  });

  it.each([
    { cambios: { fecha: '2026-09-19' }, codigo: 'camada_invalida' },
    { cambios: { cabezas: 13 }, codigo: 'saldo_de_lote_insuficiente' },
    { cambios: { cabezas: 0 }, codigo: 'camada_invalida' },
  ])('rechaza $cambios', async ({ cambios, codigo }) => {
    await expect(destetar.ejecutar(operador, destete(cambios))).rejects.toMatchObject({ codigo });
  });

  it('rechaza sacar los lechones del lote de otro dueño', async () => {
    const ajeno = loteDePrueba({ codigo: 'AJE-1', propiedad: 'de_tercero', propietario: 'Don Juan' });
    await e.dependencias.lotes.agregar(ajeno);

    await expect(destetar.ejecutar(operador, destete({ loteDeOrigenId: ajeno.id.valor }))).rejects.toThrow(
      'mismo dueño',
    );
  });

  it('con cero no toca el libro', async () => {
    await destetar.ejecutar(operador, destete({ cabezas: 0, pesoTotalKg: null, sinDestetados: 'murieron' }));

    expect(await saldo()).toEqual([['nacimiento', 'lechon', 12]]);
  });

  it('anularlo devuelve los lechones', async () => {
    const { destete: hecho } = await destetar.ejecutar(operador, destete());

    const anulado = await new AnularDesteteDeCamada(e.dependencias).ejecutar(operador, {
      desteteId: hecho.id,
      solicitud: { motivo: 'Se anotó por error' },
    });

    expect(anulado.estado).toBe('anulado');
    expect(await saldo()).toEqual([['nacimiento', 'lechon', 12]]);
  });
});
