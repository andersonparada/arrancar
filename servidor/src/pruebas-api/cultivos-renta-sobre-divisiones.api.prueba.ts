/**
 * PA-DIVa: el contrato de un terreno cubre sus divisiones y manda el más cercano que rija ese día
 * (`diseno-centros-de-costo.md` §5). La renta en porcentaje (20 %) y la de cantidad, con PostgreSQL.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { RUTA_DE_ASIGNACIONES } from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CONTRATOS, cuerpoDeContrato } from './soporte/escenario-de-contratos.js';
import { RUTA_DE_PARCELAS, cuerpoDeMedicion, cuerpoDeParcela } from './soporte/escenario-de-parcelas.js';
import { CONDICIONES_EN_ESPECIE, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';
import { PORCENTAJE, armarRentaAlCerrar, type RentaAlCerrar } from './soporte/escenario-de-renta-al-cerrar.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
// Sus datos tienen fechas de 2026.
relojDeLaAplicacionEn();
let r: RentaAlCerrar;
let contador = 0;

/** Una parcela de `manzanas` útiles, con uso de cultivo, sola o como división de otra. */
async function parcela(manzanas: string, madreId: string | null = null): Promise<string> {
  const codigo = `DV-${(contador += 1)}`;
  const cambios = { codigo, nombre: codigo, parcelaMadreId: madreId };
  const id = await r.creado(RUTA_DE_PARCELAS, cuerpoDeParcela(r.e.siembras, cambios));
  const medida = cuerpoDeMedicion({ cantidadOriginal: manzanas, cantidadUtil: manzanas });
  await r.creado(`${RUTA_DE_PARCELAS}/${id}/mediciones`, medida);
  await r.creado(`${RUTA_DE_PARCELAS}/${id}/usos`, { uso: 'cultivo_anual', desde: '2026-01-01' });
  return id;
}

/** Un terreno de 10 manzanas partido en dos lotes, de 6 y de 4. */
async function terrenoConLotes() {
  const terrenoId = await parcela('10');
  return { terrenoId, lote1: await parcela('6', terrenoId), lote2: await parcela('4', terrenoId) };
}

const base = (parcelaIds: string[]) => ({
  localidadId: r.e.siembras.localidadId,
  contraparteId: r.contraparteId,
  parcelaIds,
});

async function contrato(parcelaIds: string[], cambios: Record<string, unknown> = {}) {
  const respuesta = await r.propietario.post(RUTA_DE_CONTRATOS, cuerpoDeContrato(base(parcelaIds), cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { contratoId: respuesta.cuerpo.id as string, numero: respuesta.cuerpo.numero as number };
}

const porcentaje = (porCiento: string, cambios: Record<string, unknown> = {}) => ({
  ...CONDICIONES_EN_ESPECIE,
  ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha', cantidadPorPeriodo: null },
  ...{ unidadDeEspecie: null, porcentajeDeCosecha: porCiento },
  ...cambios,
});

/** Un ciclo de maíz sembrado en esas parcelas, con las manzanas de cada una, y sus cosechas. */
async function siembra(parcelas: Array<[string, string]>, cosechas: Array<[string, string]> = []) {
  const cuerpo = cuerpoDeCiclo(r.e.siembras, parcelas[0]![0], {
    codigo: `DVC-${(contador += 1)}`,
    cultivoId: maizId,
    parcelas: parcelas.map(([parcelaId, cantidad]) => ({ parcelaId, cantidad, unidad: 'manzana' })),
  });
  const cicloId = await r.creado(RUTA_DE_CICLOS, cuerpo);
  for (const [cantidad, fecha] of cosechas) await r.cosechar(cicloId, 'MAIZ', [cantidad, fecha]);
  return cicloId;
}

/** Lo que el cierre propone devengar de cada contrato. */
async function propuesta(cicloId: string) {
  const { ajustesDeRenta, avisos } = await r.proponer(cicloId);
  const cantidades = Object.fromEntries(ajustesDeRenta.map((a) => [a.contratoId as string, a.cantidad]));
  return { cantidades, avisos };
}

const fichaDe = async (contratoId: string) => (await r.propietario.get(`${RUTA_DE_CONTRATOS}/${contratoId}`)).cuerpo;

const avisosDeCostos = async (cicloId: string): Promise<Array<{ codigo: string; mensaje: string }>> =>
  (await r.propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.avisos;

const devengar = (datos: { cicloId: string; contratoId: string }) =>
  r.propietario.post(
    `${RUTA_DE_ASIGNACIONES}/renta-en-especie`,
    cuerpoDeRentaDe(r.e, { ...datos, articuloId: r.articulo.MAIZ }),
  );

let maizId = '';

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentadivisiones');
  maizId = await r.cultivoCon('Maíz de lotes', [{ codigo: 'MAIZ' }]);
  await r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
});

afterAll(async () => {
  await r.restablecer();
});

describe('el contrato del terreno llega a la siembra de sus lotes', () => {
  it('cuenta lo cosechado en los lotes, avisa la renta pendiente y los muestra en la ficha', async () => {
    const { lote1, lote2, terrenoId } = await terrenoConLotes();
    const propia = await parcela('4');
    const delTerreno = await contrato([terrenoId], porcentaje('20'));
    const cicloId = await siembra(
      [
        [lote1, '3'],
        [propia, '2'],
      ],
      [['100', '2026-06-15']],
    );

    const { cantidades } = await propuesta(cicloId);
    const avisos = await avisosDeCostos(cicloId);
    const ficha = await fichaDe(delTerreno.contratoId);

    expect(cantidades).toEqual({ [delTerreno.contratoId]: '12.0000' });
    expect(avisos.map((a) => a.mensaje).join(' ')).toContain(`contrato ${delTerreno.numero}`);
    expect(ficha.divisiones.map((d: { parcelaId: string }) => d.parcelaId).sort()).toEqual([lote1, lote2].sort());
    expect(ficha.divisiones.every((d: { mandaOtro: unknown }) => d.mandaOtro === null)).toBe(true);
  });

  it('el contrato de cantidad es uno solo para las dos siembras que lo comparten, con su tope', async () => {
    const { lote1, lote2, terrenoId } = await terrenoConLotes();
    const { contratoId } = await contrato([terrenoId], CONDICIONES_EN_ESPECIE);
    const primera = await siembra([[lote1, '1']]);
    const segunda = await siembra([[lote2, '1']]);

    const devengada = await devengar({ cicloId: primera, contratoId });
    const repetida = await devengar({ cicloId: segunda, contratoId });

    expect(devengada.estado, JSON.stringify(devengada.cuerpo)).toBe(201);
    expect(repetida.cuerpo.error).toMatchObject({ codigo: 'renta_excede_lo_pactado' });
  });

  it('dos siembras que comparten un contrato en porcentaje cuentan cada una lo suyo', async () => {
    const { lote1, lote2, terrenoId } = await terrenoConLotes();
    const { contratoId } = await contrato([terrenoId], porcentaje('20'));
    const primera = await siembra([[lote1, '1']], [['100', '2026-06-15']]);
    const segunda = await siembra([[lote2, '1']], [['50', '2026-06-15']]);

    expect((await propuesta(primera)).cantidades).toEqual({ [contratoId]: '20.0000' });
    expect((await propuesta(segunda)).cantidades).toEqual({ [contratoId]: '10.0000' });
  });

  it('con renta devengada en un lote no se puede dejar el contrato sin ese lote', async () => {
    const { lote1, lote2, terrenoId } = await terrenoConLotes();
    const { contratoId } = await contrato([terrenoId], CONDICIONES_EN_ESPECIE);
    const cicloId = await siembra([[lote1, '1']]);
    expect((await devengar({ cicloId, contratoId })).estado).toBe(201);
    const editar = (parcelaIds: string[], cambios: Record<string, unknown> = {}) =>
      r.propietario.put(
        `${RUTA_DE_CONTRATOS}/${contratoId}`,
        cuerpoDeContrato(base(parcelaIds), { ...CONDICIONES_EN_ESPECIE, ...cambios }),
      );

    const sinElLote = await editar([lote2]);
    const conElTerreno = await editar([terrenoId], { observaciones: 'Firmado de nuevo' });

    expect(sinElLote.cuerpo.error).toMatchObject({ codigo: 'contrato_con_renta_devengada' });
    expect(conElTerreno.estado, JSON.stringify(conElTerreno.cuerpo)).toBe(200);
  });
});

describe('el formulario del contrato', () => {
  it('sabe de qué terreno es división cada parcela', async () => {
    const { lote1, terrenoId } = await terrenoConLotes();

    const { cuerpo } = await r.propietario.get(`${RUTA_DE_CONTRATOS}/catalogos`);

    expect(cuerpo.parcelas).toContainEqual(expect.objectContaining({ id: lote1, parcelaMadreId: terrenoId }));
    expect(cuerpo.parcelas).toContainEqual(expect.objectContaining({ id: terrenoId, parcelaMadreId: null }));
  });
});

describe('el lote con contrato propio', () => {
  it('en dinero tapa al del terreno en ese lote, y las fichas y la siembra del terreno lo dicen', async () => {
    const { lote1, lote2, terrenoId } = await terrenoConLotes();
    const delTerreno = await contrato([terrenoId], porcentaje('20'));
    const delLote = await contrato([lote1]);
    const enLotes = await siembra(
      [
        [lote1, '0.5'],
        [lote2, '0.5'],
      ],
      [['100', '2026-06-15']],
    );
    const enElTerreno = await siembra([[terrenoId, '0.5']]);

    const { cantidades } = await propuesta(enLotes);
    const ficha = await fichaDe(delTerreno.contratoId);
    const avisos = await avisosDeCostos(enElTerreno);

    expect(cantidades).toEqual({ [delTerreno.contratoId]: '10.0000' });
    const manda = `para ese lote manda el ${delLote.numero}.`;
    expect(ficha.avisos.join(' ')).toContain(manda);
    expect(ficha.avisos.join(' ')).not.toContain('vigente en las mismas fechas');
    expect((await fichaDe(delLote.contratoId)).avisos.join(' ')).toContain(manda);
    expect(ficha.divisiones.find((d: { parcelaId: string }) => d.parcelaId === lote1).mandaOtro).toMatchObject({
      numero: delLote.numero,
      hasta: '2026-12-31',
    });
    expect(avisos).toContainEqual(
      expect.objectContaining({ codigo: 'contrato_en_una_division', contratoId: delLote.contratoId }),
    );
  });

  it('avisa al anotar la renta del terreno en una siembra que toma el lote de otro contrato', async () => {
    const { lote1, lote2, terrenoId } = await terrenoConLotes();
    const { contratoId, numero } = await contrato([terrenoId], CONDICIONES_EN_ESPECIE);
    await contrato([lote1]);
    const cicloId = await siembra([
      [lote1, '1'],
      [lote2, '1'],
    ]);

    const devengada = await devengar({ cicloId, contratoId });

    expect(devengada.estado, JSON.stringify(devengada.cuerpo)).toBe(201);
    expect(devengada.cuerpo.avisos).toContainEqual(
      expect.objectContaining({
        codigo: 'lote_con_otro_contrato',
        mensaje: expect.stringContaining(`del contrato ${numero}.`),
      }),
    );
  });

  it('cuando vence a mitad de la siembra, lo que sigue vuelve a ser del terreno', async () => {
    const { lote1, terrenoId } = await terrenoConLotes();
    const delTerreno = await contrato([terrenoId], porcentaje('20'));
    const delLote = await contrato([lote1], porcentaje('10', { fechaDeFin: '2026-06-30' }));
    const cicloId = await siembra(
      [[lote1, '1']],
      [
        ['100', '2026-06-15'],
        ['100', '2026-07-15'],
      ],
    );

    const { cantidades } = await propuesta(cicloId);

    expect(cantidades).toEqual({ [delLote.contratoId]: '10.0000', [delTerreno.contratoId]: '20.0000' });
  });
});

describe('el contrato del terreno que vence o que es parcial', () => {
  it('vencido a mitad de la siembra, cobra lo cosechado después en sus lotes y avisa', async () => {
    const { lote1, terrenoId } = await terrenoConLotes();
    const { contratoId } = await contrato([terrenoId], porcentaje('20', { fechaDeFin: '2026-06-30' }));
    const cicloId = await siembra(
      [[lote1, '1']],
      [
        ['100', '2026-06-15'],
        ['50', '2026-07-15'],
      ],
    );

    const { cantidades, avisos } = await propuesta(cicloId);

    expect(cantidades).toEqual({ [contratoId]: '30.0000' });
    expect(avisos.map((a) => a.mensaje).join(' ')).toContain('15/07/2026');
  });

  it('parcial, no cubre los lotes y pide marcarlos', async () => {
    const { lote1, terrenoId } = await terrenoConLotes();
    const creado = await r.propietario.post(RUTA_DE_CONTRATOS, {
      ...cuerpoDeContrato(base([terrenoId]), porcentaje('20')),
      parcelas: [{ parcelaId: terrenoId, superficieM2: '1000' }],
    });
    const cicloId = await siembra([[lote1, '1']], [['100', '2026-06-15']]);

    expect(creado.cuerpo.avisos.join(' ')).toContain('cubre solo una parte de');
    expect(creado.cuerpo.divisiones).toEqual([]);
    expect((await propuesta(cicloId)).cantidades).toEqual({});
  });
});
