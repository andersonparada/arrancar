import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
const ANULACION = '/api/ganaderia/movimientos-de-lote';
const motivo = { motivo: 'Anotado por error' };

beforeAll(async () => {
  await e.preparar('Cabezas libro', 'duenocabezaslibro');
  e.publicarPermisos();
});

const muertes = (loteId: string, cambios: Record<string, unknown>) =>
  e.propietario.post(`${LOTES}/${loteId}/muertes`, { fecha: '2026-02-02', claveDeCaptura: randomUUID(), ...cambios });

const paso = (loteId: string, cambios: Record<string, unknown>) =>
  e.propietario.post(`${LOTES}/${loteId}/pasos`, {
    fecha: '2026-02-03',
    categoria: 'oveja',
    cabezas: 5,
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const libroDe = async (loteId: string) => (await e.propietario.get(`${LOTES}/${loteId}/movimientos`)).cuerpo;

describe('entradas y muertes', () => {
  it('la entrada suma al saldo y repetirla no la duplica', async () => {
    const lote = await e.lote();
    const clave = { claveDeCaptura: randomUUID() };
    expect((await e.entrada(lote, clave)).estado).toBe(201);

    const repetida = await e.entrada(lote, clave);

    expect(repetida.cuerpo.saldos).toEqual([{ categoria: 'oveja', cabezas: 10 }]);
    expect((await e.entrada(lote, { ...clave, cabezas: 11 })).cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
  });

  it('en ovejas toda muerte pide causa; con causa queda como baja y se anula desde bajas', async () => {
    const lote = await e.lote();
    await e.entrada(lote);
    expect((await muertes(lote, { muertes: 1 })).cuerpo.error.codigo).toBe('mortalidad_pide_causa');
    const ficha = await e.propietario.get(`${LOTES}/${lote}`);
    expect(ficha.cuerpo.muertesSinCausa).toEqual({ quedanHoy: 0, nunca: true });

    const anotada = await muertes(lote, { muertes: 2, descartes: 1, causa: 'enfermedad' });

    expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBe(201);
    expect(anotada.cuerpo.saldos).toEqual([{ categoria: 'oveja', cabezas: 7 }]);
    const linea = anotada.cuerpo.movimientos.find((m: { tipo: string; cabezas: number }) => m.cabezas === 2);
    expect((await e.propietario.post(`${ANULACION}/${linea.id}/anulacion`, motivo)).cuerpo.error.codigo).toBe(
      'movimiento_de_un_documento',
    );
    const anulada = await e.propietario.post(`/api/ganaderia/bajas/${linea.bajaId}/anulacion`, motivo);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await libroDe(lote)).saldos).toEqual([{ categoria: 'oveja', cabezas: 9 }]);
  });

  it('las bajas de cabezas salen en la lista, también filtrando por finca', async () => {
    const lote = await e.lote();
    await e.entrada(lote);
    await muertes(lote, { muertes: 1, causa: 'rayo' });

    const bajas = (await e.propietario.get(`/api/ganaderia/bajas?localidadId=${e.finca}`)).cuerpo;

    expect(bajas).toContainEqual(expect.objectContaining({ loteId: lote, cabezas: 1, causa: 'rayo' }));
  });

  it('dos capturas a la vez no sacan las mismas cabezas', async () => {
    const lote = await e.lote();
    await e.entrada(lote);
    const seis = { muertes: 6, causa: 'depredador' };

    const respuestas = await Promise.all([muertes(lote, seis), muertes(lote, seis)]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect((await libroDe(lote)).saldos).toEqual([{ categoria: 'oveja', cabezas: 4 }]);
  });
});

describe('pasar cabezas, anular, cerrar y eliminar', () => {
  it('pasa a otro lote y a otra categoría; anular deshace las dos filas y queda en la auditoría', async () => {
    const origen = await e.lote();
    const destino = await e.lote();
    await e.entrada(origen);

    const pasado = await paso(origen, { loteDestinoId: destino, categoriaDestino: 'carnero' });

    expect(pasado.estado, JSON.stringify(pasado.cuerpo)).toBe(201);
    expect((await libroDe(destino)).saldos).toEqual([{ categoria: 'carnero', cabezas: 5 }]);
    const salida = pasado.cuerpo.movimientos.find((m: { tipo: string }) => m.tipo === 'paso_salida');
    const anulado = await e.propietario.post(`${ANULACION}/${salida.id}/anulacion`, motivo);
    expect(anulado.cuerpo.saldos).toEqual([{ categoria: 'oveja', cabezas: 10 }]);
    expect((await libroDe(destino)).saldos).toEqual([]);
    const auditadas = await comoPropietario<{ registro_id: string }>(
      `select registro_id from core.auditoria where recurso = 'ganaderia.lotes' and accion = 'anular' and registro_id = any($1)`,
      [pasado.cuerpo.movimientos.map((m: { id: string }) => m.id)],
    );
    expect(auditadas.length).toBeGreaterThan(0);
  });

  it('no anula la entrada de la que ya salieron cabezas y dice qué anular antes', async () => {
    const origen = await e.lote();
    const destino = await e.lote();
    const entrada = await e.entrada(origen);
    await paso(origen, { loteDestinoId: destino });

    const respuesta = await e.propietario.post(`${ANULACION}/${entrada.cuerpo.movimientos[0].id}/anulacion`, motivo);

    expect(respuesta.cuerpo.error.codigo).toBe('saldo_de_lote_insuficiente');
    expect(respuesta.cuerpo.error.mensaje).toContain('el paso de cabezas del 03/02/2026');
  });

  it('no pasa cabezas a un lote de otra finca ni a uno con animales', async () => {
    const origen = await e.lote();
    await e.entrada(origen);
    const lejos = await e.lote({ localidadId: e.otraFinca });
    const porAnimal = await e.lote({ manejo: 'por_animal' });

    expect((await paso(origen, { loteDestinoId: lejos })).cuerpo.error.codigo).toBe('movimiento_de_lote_invalido');
    expect((await paso(origen, { loteDestinoId: porAnimal })).cuerpo.error.codigo).toBe('lote_de_otro_manejo');
  });

  it('con cabezas no se cierra ni se elimina; vacío se cierra, y cerrado no admite movimientos', async () => {
    const lote = await e.lote();
    await e.entrada(lote);
    const cierre = { fecha: '2026-03-01' };
    expect((await e.propietario.post(`${LOTES}/${lote}/cierre`, cierre)).cuerpo.error.mensaje).toContain('10 cabezas');
    await muertes(lote, { muertes: 10, causa: 'rayo' });

    expect((await e.propietario.delete(`${LOTES}/${lote}`)).estado).toBe(409);
    expect((await e.propietario.post(`${LOTES}/${lote}/cierre`, cierre)).estado).toBe(200);
    expect((await e.entrada(lote)).cuerpo.error.codigo).toBe('lote_cerrado');
  });

  it('un lote por cabezas no recibe animales con arete ni cambia de manejo si ya tuvo cabezas', async () => {
    const lote = await e.lote();
    await e.entrada(lote);
    const { manejo, especie, localidadId, ...datos } = e.datosDeLote();

    const cambiado = await e.propietario.put(`${LOTES}/${lote}`, { ...datos, manejo: 'por_animal', propiedad: null });
    const alta = await e.propietario.post('/api/ganaderia/animales', {
      arete: 'OV-1',
      especie: 'ovino',
      sexo: 'hembra',
      proposito: 'engorde',
      categoria: 'oveja',
      fechaDeNacimiento: '2024-01-01',
      fechaDeAlta: '2026-01-10',
      localidadId: e.finca,
      pesoAlAltaKg: '45',
      fierroAjeno: 'Sin fierro',
    });
    expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    const animal = await e.propietario.post(`${LOTES}/${lote}/animales`, {
      animalIds: [alta.cuerpo.animal.id],
      fecha: '2026-02-05',
    });

    expect(cambiado.cuerpo.error.codigo).toBe('lote_invalido');
    expect(animal.cuerpo.error.codigo).toBe('lote_de_otro_manejo');
  });
});
