import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { CAMADAS, codigoDe, EscenarioDeCamadas, PARTOS } from './soporte/escenario-de-camadas.js';
import { LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeCamadas(entorno);
const motivo = { motivo: 'Cerda equivocada' };

beforeAll(async () => {
  await e.preparar('Porqueriza', 'duenoporqueriza');
});

const anular = (partoId: string, quien: ClienteApi = e.propietario) =>
  quien.post(`${PARTOS}/${partoId}/anulacion`, motivo);

describe('servicio de la cerda', () => {
  it('dos dosis del mismo celo son un servicio; otro celo se confirma', async () => {
    const cerda = await e.cerda();
    const primera = await e.servicio(cerda, '2026-02-01');
    const segunda = await e.servicio(cerda, '2026-02-02');
    const confirmada = await e.servicio(cerda, '2026-02-03', { otroCelo: true });

    expect([primera.estado, segunda.estado, confirmada.estado]).toEqual([201, 422, 201]);
    expect(codigoDe(segunda)).toBe('mismo_celo');
    expect((await e.propietario.get(`/api/ganaderia/servicios?hembraId=${cerda}`)).cuerpo).toHaveLength(2);
  });
});

describe('parto con camada', () => {
  it('pare a los 113 días: entran 12 lechones con su peso y la madre se propone como cerda', async () => {
    const [cerda, lote] = [await e.cerda(), await e.lechonera()];
    const servicio = (await e.servicio(cerda, '2026-02-01')).cuerpo.servicio.id as string;
    const clave = randomUUID();

    const parto = await e.camada(cerda, lote, { servicioId: servicio, claveDeCaptura: clave });
    const reintento = await e.camada(cerda, lote, { servicioId: servicio, claveDeCaptura: clave });

    expect([parto.estado, reintento.estado], JSON.stringify(parto.cuerpo)).toEqual([201, 200]);
    expect(parto.cuerpo).toMatchObject({ categoriaPropuestaDeLaMadre: 'cerda', parto: { loteDeCriasId: lote } });
    const libro = await e.libro(lote);
    expect(libro.saldos).toEqual([{ categoria: 'lechon', cabezas: 12 }]);
    expect(libro.movimientos).toMatchObject([
      { tipo: 'nacimiento', pesoTotalKg: '17.40', partoId: parto.cuerpo.parto.id, madreId: cerda },
    ]);
  });

  it('la cerda no pare cría por cría y el nacimiento no se anula desde el lote', async () => {
    const [cerda, lote] = [await e.cerda(), await e.lechonera()];
    const porCria = await e.propietario.post(PARTOS, { madreId: cerda, fecha: '2026-05-25', crias: [] });
    await e.camada(cerda, lote);
    const [nacimiento] = (await e.libro(lote)).movimientos;
    const desdeElLote = await e.propietario.post(
      `/api/ganaderia/movimientos-de-lote/${nacimiento.id}/anulacion`,
      motivo,
    );

    expect(codigoDe(porCria)).toBe('especie_con_camada');
    expect(codigoDe(desdeElLote)).toBe('movimiento_de_un_documento');
  });

  it('solo de momias se anota como aborto, sin lote', async () => {
    const cerda = await e.cerda();
    const nada = { criasVivas: 0, criasMuertas: 0, criasMomificadas: 3, pesoTotalKg: null };

    const normal = await e.camada(cerda, null, nada);
    const aborto = await e.camada(cerda, null, { ...nada, tipo: 'aborto' });

    expect(normal.cuerpo.error.mensaje).toContain('como aborto');
    expect(aborto.estado, JSON.stringify(aborto.cuerpo)).toBe(201);
  });

  it('rechaza el lote de otro dueño, el de otra finca y una vaca', async () => {
    const cerda = await e.cerda();
    const ajeno = await e.lechonera({ propiedad: 'de_tercero', propietario: 'Don Juan' });
    const lejos = await e.lechonera({ localidadId: e.otraFinca });
    const vaca = await e.cerda({ especie: 'bovino', categoria: 'vaca' });

    for (const [madre, lote] of [
      [cerda, ajeno],
      [cerda, lejos],
      [vaca, ajeno],
    ] as const)
      expect(codigoDe(await e.camada(madre, lote))).toBe('camada_invalida');
    expect((await e.libro(ajeno)).movimientos).toEqual([]);
  });

  it('no fecha el parto antes de un traslado del lote', async () => {
    const lote = await e.lechonera();
    await e.entrada(lote, { categoria: 'destetado', fecha: '2026-04-01' });
    const traslado = { fecha: '2026-06-01', loteId: lote, localidadDeDestinoId: e.otraFinca };
    const trasladado = await e.propietario.post('/api/ganaderia/traslados', {
      ...traslado,
      claveDeCaptura: randomUUID(),
    });
    expect(trasladado.estado, JSON.stringify(trasladado.cuerpo)).toBe(201);
    const enLaOtra = await e.cerda({ localidadId: e.otraFinca });

    const antes = await e.camada(enLaOtra, lote);

    expect(codigoDe(antes), JSON.stringify(antes.cuerpo)).toBe('anterior_a_un_traslado');
  });
});

describe('anular un parto con camada', () => {
  it('pide anular antes las muertes y después deja el lote en cero', async () => {
    const [cerda, lote] = [await e.cerda(), await e.lechonera()];
    const partoId = (await e.camada(cerda, lote)).cuerpo.parto.id as string;
    await e.muertes(lote, '2026-05-26');

    const conMuertes = await anular(partoId);
    const [, muerte] = (await e.libro(lote)).movimientos;
    await e.propietario.post(`/api/ganaderia/movimientos-de-lote/${muerte.id}/anulacion`, motivo);
    const anulado = await anular(partoId);

    expect(conMuertes.cuerpo.error.codigo).toBe('saldo_de_lote_insuficiente');
    expect(conMuertes.cuerpo.error.mensaje).toContain('26/05/2026 (1)');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await e.libro(lote)).saldos).toEqual([]);
  });

  it('quien no ve la finca donde hoy está el lote no anula ni ve la cerda', async () => {
    const [cerda, lote] = [await e.cerda(), await e.lechonera()];
    const partoId = (await e.camada(cerda, lote)).cuerpo.parto.id as string;
    const traslado = { fecha: '2026-06-01', loteId: lote, localidadDeDestinoId: e.otraFinca };
    await e.propietario.post('/api/ganaderia/traslados', { ...traslado, claveDeCaptura: randomUUID() });
    const permisos = ['ganaderia.reproduccion.ver', 'ganaderia.reproduccion.anular', 'ganaderia.lotes.ver'];
    const soloUna = async (nombres: string, finca: string) => {
      const usuario = await crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Unafinca', permisos });
      const { id } = (await usuario.get('/api/sesion')).cuerpo.usuario;
      await e.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [finca] });
      return usuario;
    };
    const deLaCerda = await soloUna('Ana', e.finca);
    const delLote = await soloUna('Beto', e.otraFinca);

    const anulado = await anular(partoId, deLaCerda);
    const libro = (await delLote.get(`${LOTES}/${lote}/movimientos`)).cuerpo;

    expect(codigoDe(anulado), JSON.stringify(anulado.cuerpo)).toBe('lote_fuera_de_la_vista');
    expect(libro.movimientos[0]).toMatchObject({ partoId, madreId: null });
    expect((await e.propietario.get(`${PARTOS}/${partoId}`)).cuerpo.estado).toBe('vigente');
  });

  it('exige el permiso de registrar para la camada', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Vera',
      apellidos: 'Solover',
      permisos: ['ganaderia.reproduccion.ver'],
    });
    const [cerda, lote] = [await e.cerda(), await e.lechonera()];

    const camada = { madreId: cerda, loteId: lote, fecha: '2026-05-25', criasVivas: 8 };

    expect((await soloVer.post(CAMADAS, camada)).estado).toBe(403);
  });
});
