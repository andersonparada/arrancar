import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Lote } from '../../../dominio/lote.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { escenario, operador } from '../../../pruebas/escenario-de-reproduccion.js';
import type { SolicitudDeCamada } from '../../dto/reproduccion.dto.js';
import { RegistrarCamada } from './registrar-camada.js';

let e: Awaited<ReturnType<typeof escenario>>;
let cerda: string;
let lote: Lote;
let registrar: RegistrarCamada;

const camada = (cambios: Partial<SolicitudDeCamada> = {}): SolicitudDeCamada => ({
  madreId: cerda,
  fecha: '2026-09-20',
  tipo: 'normal',
  criasVivas: 12,
  criasMuertas: 1,
  criasMomificadas: 1,
  pesoTotalKg: '17.40',
  loteId: lote.id.valor,
  servicioId: null,
  claveDeCaptura: 'clave-1',
  ...cambios,
});

beforeEach(async () => {
  e = await escenario();
  const { configuracion } = e.dependencias;
  (configuracion as unknown as { habilitadas: string[] }).habilitadas = ['bovino', 'porcino'];
  const datos = { especie: 'porcino', categoria: 'primeriza', proposito: 'cria' } as const;
  cerda = (await e.alta.ejecutar(operador, altaDePrueba('C-1', datos))).animal.id;
  lote = Lote.crear(Identificador.desde(operador.empresaId), {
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
  });
  await e.dependencias.lotes.agregar(lote);
  e.movimientos.usuarioId = operador.usuarioId;
  registrar = new RegistrarCamada(e.dependencias);
});

const libro = async () => (await e.movimientos.delLote(lote.id.valor)).map((m) => m.instantanea());

describe('registrar la camada', () => {
  it('mete los vivos como lechones, propone «cerda» y no suma dos veces al reintentar', async () => {
    const primera = await registrar.ejecutar(operador, camada());
    const otraVez = await registrar.ejecutar(operador, camada());

    expect(primera.categoriaPropuestaDeLaMadre).toBe('cerda');
    expect([primera.repetido, otraVez.repetido]).toEqual([false, true]);
    expect(await libro()).toEqual([
      expect.objectContaining({ tipo: 'nacimiento', categoria: 'lechon', cabezas: 12, partoId: primera.parto.id }),
    ]);
  });

  it('rechaza la misma clave con otro contenido', async () => {
    await registrar.ejecutar(operador, camada());

    await expect(registrar.ejecutar(operador, camada({ pesoTotalKg: '18' }))).rejects.toMatchObject({
      codigo: 'clave_de_captura_reutilizada',
    });
  });

  it('sin nacidos vivos no toca el libro', async () => {
    const sinVivos = camada({ criasVivas: 0, loteId: null, pesoTotalKg: null });

    await registrar.ejecutar(operador, sinVivos);

    expect(await libro()).toEqual([]);
  });

  it('anular el parto anula la entrada del lote', async () => {
    const { parto } = await registrar.ejecutar(operador, camada());

    await e.anular.ejecutar(operador, { partoId: parto.id, solicitud: { motivo: 'Se anotó por error' } });

    expect((await libro()).map((m) => m.estado)).toEqual(['anulado']);
  });
});

describe('el aborto de una primeriza', () => {
  it('no es un parto: no se propone pasarla a «cerda»', async () => {
    const momias = { tipo: 'aborto', criasVivas: 0, criasMuertas: 0, loteId: null, pesoTotalKg: null } as const;

    const anotado = await registrar.ejecutar(operador, camada(momias));
    const otraVez = await registrar.ejecutar(operador, camada(momias));

    expect([anotado.categoriaPropuestaDeLaMadre, otraVez.categoriaPropuestaDeLaMadre]).toEqual([null, null]);
  });
});
