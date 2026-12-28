import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/ganaderia/dominio/ganancia-diaria.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { DESTETES, EscenarioDeCamadas } from './soporte/escenario-de-camadas.js';

const PENDIENTES = '/api/ganaderia/reproduccion/pendientes';
const entorno = usarEntornoApi();
const e = new EscenarioDeCamadas(entorno);
let hoy = '';
const hace = (dias: number) => sumarDias(hoy, -dias);

beforeAll(async () => {
  await e.preparar('Pendientera', 'duenopendientera');
  hoy = (await pendientes()).hoy;
});

const pendientes = async () => (await e.propietario.get(PENDIENTES)).cuerpo;
const idsDe = (lista: { animalId: string }[]) => lista.map((p) => p.animalId);

async function parida(dias: number) {
  const cerda = await e.cerda();
  const parto = await e.camada(cerda, await e.lechonera(), { fecha: hace(dias) });
  expect(parto.estado, JSON.stringify(parto.cuerpo)).toBe(201);
  return { cerda, partoId: parto.cuerpo.parto.id as string };
}

async function servida(dias: number) {
  const cerda = await e.cerda();
  expect((await e.servicio(cerda, hace(dias))).estado).toBe(201);
  return cerda;
}

describe('pendientes de las cerdas', () => {
  it('avisa repetir celo, diagnosticar hasta los 40 días y el parto 7 días antes', async () => {
    const [celo, diagnosticar, vieja, porParir] = [
      await servida(20),
      await servida(30),
      await servida(41),
      await servida(108),
    ];

    const lista = await pendientes();

    expect(idsDe(lista.porRepetirCelo)).toEqual([celo]);
    expect(idsDe(lista.porPalpar)).toContain(diagnosticar);
    expect(idsDe(lista.porPalpar)).not.toContain(vieja);
    expect(idsDe(lista.proximosPartos)).toEqual([porParir]);
  });

  it('«Por destetar» trae la camada hasta que se anota y luego avisa la destetada sin servir', async () => {
    const reciente = await parida(20);
    const porDestetar = await parida(30);

    const antes = await pendientes();
    const anotado = await e.propietario.post(DESTETES, {
      partoId: porDestetar.partoId,
      fecha: hace(8),
      cabezas: 10,
      claveDeCaptura: randomUUID(),
    });
    const despues = await pendientes();

    expect(antes.camadasPorDestetar).toMatchObject([
      { animalId: porDestetar.cerda, partoId: porDestetar.partoId, nacidosVivos: 12, fechaIndicada: hace(9) },
    ]);
    expect(idsDe(antes.camadasPorDestetar)).not.toContain(reciente.cerda);
    expect(anotado.estado, JSON.stringify(anotado.cuerpo)).toBe(201);
    expect(despues.camadasPorDestetar).toEqual([]);
    expect(idsDe(despues.destetadasSinServir)).toEqual([porDestetar.cerda]);
  });
});
