import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { codigoDe, DESTETES, EscenarioDeCamadas, PARTOS } from './soporte/escenario-de-camadas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeCamadas(entorno);
const motivo = { motivo: 'Se anotó por error' };

beforeAll(async () => {
  await e.preparar('Destetadora', 'duenodestetadora');
});

const destete = (partoId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(DESTETES, {
    partoId,
    fecha: '2026-06-15',
    cabezas: 10,
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const ficha = async (cerda: string) =>
  (await e.propietario.get(`/api/ganaderia/animales/${cerda}/reproduccion`)).cuerpo;

/** Una cerda servida el 1 de febrero que parió 12 vivos el 25 de mayo en un lote propio. */
async function camadaNacida(cambios: Record<string, unknown> = {}) {
  const [cerda, lote] = [await e.cerda(), await e.lechonera()];
  await e.servicio(cerda, '2026-02-01');
  const parto = await e.camada(cerda, lote, cambios);
  expect(parto.estado, JSON.stringify(parto.cuerpo)).toBe(201);
  return { cerda, lote, partoId: parto.cuerpo.parto.id as string };
}

describe('destete de la camada', () => {
  it('pasa a otro lote, deja vacía a la cerda y da 16.67 % de mortalidad y 0.226 kg por día', async () => {
    const { cerda, lote, partoId } = await camadaNacida();
    await e.muertes(lote, '2026-05-26');
    await e.muertes(lote, '2026-06-02');
    const otro = await e.lechonera();
    const datos = { pesoTotalKg: '62', loteDeDestinoId: otro, claveDeCaptura: randomUUID() };

    const primero = await destete(partoId, datos);
    const reintento = await destete(partoId, datos);
    const repetido = await destete(partoId, { loteDeDestinoId: otro });
    await e.servicio(cerda, '2026-06-20');

    expect([primero.estado, reintento.estado], JSON.stringify(primero.cuerpo)).toEqual([201, 200]);
    expect(codigoDe(repetido)).toBe('camada_destetada');
    expect((await e.libro(lote)).saldos).toEqual([]);
    expect((await e.libro(lote)).mortalidadDeLactancia).toMatchObject({ porcentaje: 16.67 });
    expect((await e.libro(otro)).saldos).toEqual([{ categoria: 'destetado', cabezas: 10 }]);
    expect(await ficha(cerda)).toMatchObject({
      estado: 'servida',
      indicadores: { diasAbiertos: null, duracionDeLaLactanciaDias: null },
      cifrasDeCerda: {
        nacidosVivos: 12,
        destetados: 10,
        diasDeDesteteAServicio: 5,
        camadas: [{ gananciaDiariaKg: 0.226 }],
      },
    });
  });

  it('en la sala compartida de 20 con 2 muertos acepta 9 y 9, y rechaza 9 y 10', async () => {
    const sala = async () => {
      const lote = await e.lechonera();
      const partos: string[] = [];
      for (const criasVivas of [12, 8]) {
        const parto = await e.camada(await e.cerda(), lote, { criasVivas });
        partos.push(parto.cuerpo.parto.id as string);
      }
      await e.muertes(lote, '2026-05-26', 2);
      return { lote, partos };
    };
    const primera = await sala();
    const segunda = await sala();

    const nueve = [
      await destete(primera.partos[0]!, { cabezas: 9 }),
      await destete(primera.partos[1]!, { cabezas: 9 }),
    ];
    await destete(segunda.partos[0]!, { cabezas: 9 });
    const diez = await destete(segunda.partos[1]!, { cabezas: 10 });

    expect(nueve.map((r) => r.estado)).toEqual([201, 201]);
    expect(codigoDe(diez), JSON.stringify(diez.cuerpo)).toBe('saldo_de_lote_insuficiente');
    expect((await e.libro(primera.lote)).saldos).toEqual([{ categoria: 'destetado', cabezas: 18 }]);
  });

  it('servida al día 30 y destetada al 45 sigue servida, con aviso de que aún cría', async () => {
    const { cerda, partoId } = await camadaNacida();

    const servicio = await e.servicio(cerda, '2026-06-24');
    await destete(partoId, { fecha: '2026-07-09' });

    expect(servicio.cuerpo.avisos).toMatchObject([{ codigo: 'cerda_lactando' }]);
    expect(await ficha(cerda)).toMatchObject({ estado: 'servida', cifrasDeCerda: { diasDeDesteteAServicio: null } });
  });
});

describe('destete sin lechones', () => {
  it.each([
    { sinDestetados: 'murieron', destetados: 0 },
    { sinDestetados: 'vendidos_o_pasados', destetados: null },
  ])('por «$sinDestetados» la cifra queda $destetados y la cerda vacía', async ({ sinDestetados, destetados }) => {
    const { cerda, partoId } = await camadaNacida();

    const cerrado = await destete(partoId, { cabezas: 0, sinDestetados, fecha: '2026-08-13' });

    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(201);
    expect(await ficha(cerda)).toMatchObject({ estado: 'vacia', cifrasDeCerda: { destetados } });
  });

  it('exige decir por qué no destetó ninguno', async () => {
    const { partoId } = await camadaNacida();

    expect(codigoDe(await destete(partoId, { cabezas: 0 }))).toBe('camada_invalida');
  });

  it('contra la anulación del parto a la vez solo pasa una de las dos', async () => {
    const { partoId } = await camadaNacida();

    const respuestas = await Promise.all([
      destete(partoId, { cabezas: 0, sinDestetados: 'murieron' }),
      e.propietario.post(`${PARTOS}/${partoId}/anulacion`, motivo),
    ]);

    expect(respuestas.filter((r) => r.estado < 300)).toHaveLength(1);
  });
});

describe('anular', () => {
  it('el parto pide anular antes el destete, y el paso no se anula desde el lote', async () => {
    const { cerda, lote, partoId } = await camadaNacida();
    const desteteId = (await destete(partoId)).cuerpo.destete.id as string;
    const paso = (await e.libro(lote)).movimientos.find((m: { tipo: string }) => m.tipo === 'paso_salida');

    const desdeElLote = await e.propietario.post(`/api/ganaderia/movimientos-de-lote/${paso.id}/anulacion`, motivo);
    const antes = await e.propietario.post(`${PARTOS}/${partoId}/anulacion`, motivo);
    const anulado = await e.propietario.post(`${DESTETES}/${desteteId}/anulacion`, motivo);
    const despues = await e.propietario.post(`${PARTOS}/${partoId}/anulacion`, motivo);

    expect(codigoDe(desdeElLote)).toBe('movimiento_de_un_documento');
    expect(codigoDe(antes)).toBe('camada_destetada');
    expect([anulado.estado, despues.estado], JSON.stringify(anulado.cuerpo)).toEqual([200, 200]);
    expect((await e.libro(lote)).saldos).toEqual([]);
    expect((await ficha(cerda)).destetesDeCamada).toMatchObject([{ id: desteteId, estado: 'anulado' }]);
  });

  it('la cerda que está en otra finca no desteta desde su ficha', async () => {
    const { cerda, partoId } = await camadaNacida();
    const traslado = { fecha: '2026-06-01', animalIds: [cerda], localidadDeDestinoId: e.otraFinca };
    const trasladada = await e.propietario.post('/api/ganaderia/traslados', {
      ...traslado,
      claveDeCaptura: randomUUID(),
    });
    expect(trasladada.estado, JSON.stringify(trasladada.cuerpo)).toBe(201);

    const respuesta = await destete(partoId);

    expect(respuesta.cuerpo.error.mensaje).toContain('desde el lote');
  });

  it('exige el permiso de registrar y el de anular', async () => {
    const { partoId } = await camadaNacida();
    const desteteId = (await destete(partoId)).cuerpo.destete.id as string;
    const soloVer = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Vera',
      apellidos: 'Solover',
      permisos: ['ganaderia.reproduccion.ver'],
    });

    const anulacion = await soloVer.post(`${DESTETES}/${desteteId}/anulacion`, motivo);
    const datos = { partoId, fecha: '2026-06-15', cabezas: 1, claveDeCaptura: randomUUID() };
    const registro = await soloVer.post(DESTETES, datos);

    expect([anulacion.estado, registro.estado]).toEqual([403, 403]);
  });
});
