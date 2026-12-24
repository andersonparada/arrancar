/**
 * La renta en porcentaje usa la parcela anotada en la cosecha (CU-7h): la base se copia en el ciclo con su primera
 * cosecha, se anota con la misma cuenta del cierre y `pedir_parcela` puede exigir la parcela.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CONTRATOS, cuerpoDeContrato, crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { CONDICIONES_EN_ESPECIE, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';

const COSECHAS = '/api/cultivos/cosechas';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let contraparteId = '';
let contador = 0;

const propietario = () => propietarioDe(e);

/** Un ciclo con dos parcelas iguales (A y B) y un contrato del 20 % sobre A. */
async function cicloDeDosParcelas(fechaDeFin = '2026-12-31') {
  contador += 1;
  const crear = (letra: string) =>
    crearParcelaSembrable(e.siembras, { codigo: `PP-${contador}${letra}`, uso: 'cultivo_anual' });
  const [a, b] = [await crear('A'), await crear('B')];
  const ciclo = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e.siembras, a, {
      codigo: `PPC-${contador}`,
      parcelas: [a, b].map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' })),
    }),
  );
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  const contrato = await propietario().post(
    RUTA_DE_CONTRATOS,
    cuerpoDeContrato(
      { localidadId: e.siembras.localidadId, contraparteId, parcelaIds: [a] },
      {
        ...CONDICIONES_EN_ESPECIE,
        formaDeRenta: 'especie_porcentaje',
        periodicidad: 'por_cosecha',
        cantidadPorPeriodo: null,
        porcentajeDeCosecha: '20',
        fechaDeFin,
      },
    ),
  );
  expect(contrato.estado, JSON.stringify(contrato.cuerpo)).toBe(201);
  return { a, b, cicloId: ciclo.cuerpo.id as string, contratoId: contrato.cuerpo.id as string };
}

async function cosechar(cicloId: string, cantidad: string, parcelaId: string | null = null) {
  return propietario().post(COSECHAS, {
    cicloId,
    parcelaId,
    fecha: '2026-05-20',
    bodegaId,
    renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
  });
}

const anular = (cosechaId: string) => propietario().post(`${COSECHAS}/${cosechaId}/anular`, { motivo: 'Prueba' });

const anotar = (contratoId: string, cicloId: string, cantidad: string) =>
  propietario().post(`${RUTA}/renta-en-especie`, cuerpoDeRentaDe(e, { contratoId, articuloId, cicloId }, { cantidad }));

async function configurar(clave: string, valor: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

const baseDelCiclo = async (cicloId: string) =>
  (
    await consultar<{ base_de_la_cosecha: string | null }>(
      'select base_de_la_cosecha from cultivos.ciclos where id = $1',
      [cicloId],
    )
  )[0]!.base_de_la_cosecha;

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentaporparcela');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Parcela, S. A.');
});

describe('la renta en porcentaje con la parcela anotada', () => {
  it('cuenta entera la cosecha anotada en sus parcelas y por área la que no la trae, con su cuenta', async () => {
    const { a, b, cicloId, contratoId } = await cicloDeDosParcelas();
    await cosechar(cicloId, '40', a);
    await cosechar(cicloId, '70', b);
    await cosechar(cicloId, '10');

    const sobrepasa = await anotar(contratoId, cicloId, '9.0001');
    const justa = await anotar(contratoId, cicloId, '9');

    expect(sobrepasa.cuerpo.error).toMatchObject({ codigo: 'renta_excede_la_cosecha' });
    expect(justa.estado, JSON.stringify(justa.cuerpo)).toBe(201);
    expect(justa.cuerpo.avisos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          mensaje: expect.stringContaining('anotado en sus parcelas 40 + repartido por área 5 = 45'),
        }),
        expect.objectContaining({ codigo: 'cosecha_repartida_por_area' }),
      ]),
    );
  });

  it('anular una cosecha de otra parcela no la frena; anular la suya sí', async () => {
    const { a, b, cicloId, contratoId } = await cicloDeDosParcelas();
    const deA = await cosechar(cicloId, '50', a);
    const deB = await cosechar(cicloId, '50', b);
    await anotar(contratoId, cicloId, '10');

    const otra = await anular(deB.cuerpo.id);
    const suya = await anular(deA.cuerpo.id);

    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(200);
    expect(suya.cuerpo.error).toMatchObject({ codigo: 'cosecha_con_renta_devengada' });
  });

  it('sin cosecha en sus parcelas el tope es cero, lo explica y no avisa que falte la renta', async () => {
    const { b, cicloId, contratoId } = await cicloDeDosParcelas();
    await cosechar(cicloId, '50', b);

    const costos = await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
    const renta = await anotar(contratoId, cicloId, '1');

    expect(costos.cuerpo.avisos).toEqual([]);
    expect(renta.cuerpo.error.mensaje).toContain('Aún no hay cosecha anotada en las parcelas de este contrato');
  });

  it('el ciclo conserva la base de su primera cosecha aunque cambie la configuración', async () => {
    const { b, cicloId, contratoId } = await cicloDeDosParcelas();
    await cosechar(cicloId, '50', b);
    await configurar('cultivos.renta_en_especie.base_de_la_cosecha', 'area_sembrada');

    const nuevo = await cicloDeDosParcelas();
    await cosechar(nuevo.cicloId, '50', nuevo.b);

    await configurar('cultivos.renta_en_especie.base_de_la_cosecha', 'parcela_anotada');

    expect(await baseDelCiclo(cicloId)).toBe('parcela_anotada');
    expect(await baseDelCiclo(nuevo.cicloId)).toBe('area_sembrada');
    expect((await anotar(contratoId, cicloId, '1')).estado).toBe(422);
    expect((await anotar(nuevo.contratoId, nuevo.cicloId, '5')).estado).toBe(201);
    await expect(
      consultar(`update cultivos.ciclos set base_de_la_cosecha = 'area_sembrada' where id = $1`, [cicloId]),
    ).rejects.toThrow('no se puede cambiar');
  });

  it('con pedir_parcela obligatoria rechaza la cosecha sin parcela en un ciclo de varias', async () => {
    const { a, cicloId } = await cicloDeDosParcelas();
    await configurar('cultivos.cosechas.pedir_parcela', 'obligatoria');

    const sin = await cosechar(cicloId, '5');
    const con = await cosechar(cicloId, '5', a);
    await configurar('cultivos.cosechas.pedir_parcela', 'opcional');

    expect(sin.cuerpo.error.mensaje).toBe('Diga de qué parcela salió la cosecha.');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(201);
    expect(con.cuerpo.parcelaId).toBe(a);
  });
});

describe('la nota de la renta en la rentabilidad por parcela', () => {
  it('sale cuando un ciclo de varias parcelas tiene renta que se paga con cosecha', async () => {
    const { a, cicloId, contratoId } = await cicloDeDosParcelas();
    await cosechar(cicloId, '50', a);
    expect((await anotar(contratoId, cicloId, '5')).estado).toBe(201);

    const reporte = await propietario().get('/api/cultivos/reportes/rentabilidad?desde=2026-01-01&hasta=2026-12-31');

    const seccion = reporte.cuerpo.secciones.find((s: { clave: string }) => s.clave === 'por-parcela');
    expect(seccion.notas.join(' ')).toContain('La renta que se paga con cosecha se reparte por superficie');
  });
});

describe('pedir_parcela', () => {
  const guardar = (nivel: string) =>
    entorno.soporte.put('/api/configuracion/cultivos.cosechas.pedir_parcela', {
      ...{ nivel, valor: 'opcional', motivo: 'Prueba' },
    });

  it('se fija por cuenta o por empresa, con motivo, y no por instalación', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
    const sinMotivo = await entorno.soporte.put('/api/configuracion/cultivos.cosechas.pedir_parcela', {
      ...{ nivel: 'empresa', valor: 'opcional' },
    });

    expect((await guardar('empresa')).estado).toBe(204);
    expect((await guardar('cuenta')).estado).toBe(204);
    expect((await guardar('instalacion')).estado).not.toBe(204);
    expect(sinMotivo.estado).not.toBe(204);
  });

  it('con no_pedir y varias parcelas, la que llega por la API se valida y se guarda', async () => {
    const { a, cicloId } = await cicloDeDosParcelas();
    const ajena = (await cicloDeDosParcelas()).a;
    await configurar('cultivos.cosechas.pedir_parcela', 'no_pedir');

    const sin = await cosechar(cicloId, '5');
    const con = await cosechar(cicloId, '5', a);
    const deOtroCiclo = await cosechar(cicloId, '5', ajena);
    await configurar('cultivos.cosechas.pedir_parcela', 'opcional');

    expect(sin.cuerpo.parcelaId).toBeNull();
    expect(con.cuerpo.parcelaId).toBe(a);
    expect(deOtroCiclo.estado).toBe(400);
  });
});

describe('dos contratos seguidos sobre la misma parcela', () => {
  it('anotar, cerrar y anular usan el mismo tope', async () => {
    const { a, b, cicloId, contratoId } = await cicloDeDosParcelas('2026-05-31');
    const segundo = await propietario().post(
      RUTA_DE_CONTRATOS,
      cuerpoDeContrato(
        { localidadId: e.siembras.localidadId, contraparteId, parcelaIds: [a] },
        {
          ...CONDICIONES_EN_ESPECIE,
          formaDeRenta: 'especie_porcentaje',
          periodicidad: 'por_cosecha',
          cantidadPorPeriodo: null,
          porcentajeDeCosecha: '30',
          fechaDeInicio: '2026-06-01',
        },
      ),
    );
    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(201);
    await cosechar(cicloId, '50', a);
    const deB = await cosechar(cicloId, '50', b);

    const sobrepasa = await anotar(contratoId, cicloId, '10.0001');
    const justa = await anotar(contratoId, cicloId, '10');
    const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});
    const anulada = await anular(deB.cuerpo.id);

    expect(sobrepasa.estado).toBe(422);
    expect(justa.estado, JSON.stringify(justa.cuerpo)).toBe(201);
    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(propuesta.cuerpo.ajustesDeRenta).toEqual([]);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(JSON.stringify(deB.cuerpo)).not.toContain('Dueño de la Parcela');
    expect(JSON.stringify(deB.cuerpo)).not.toContain(contratoId);
  });
});

describe('migración 0074: los ciclos que ya tienen cosechas quedan repartidos por área', () => {
  it('llena solo los ciclos con cosechas, vigentes o anuladas', async () => {
    const conCosechas = await cicloDeDosParcelas();
    const sinCosechas = await cicloDeDosParcelas();
    const cosecha = await cosechar(conCosechas.cicloId, '10');
    await anular(cosecha.cuerpo.id);
    // Simula un ciclo anterior a la migración: el disparador no deja volver a vacío, así que se apaga un momento.
    await consultar('alter table cultivos.ciclos disable trigger ciclos_base_de_la_cosecha_fija');
    await consultar('update cultivos.ciclos set base_de_la_cosecha = null where id = $1', [conCosechas.cicloId]);
    await consultar('alter table cultivos.ciclos enable trigger ciclos_base_de_la_cosecha_fija');
    const archivo = new URL('../modulos/cultivos/migraciones/0074_cu7h_cosechado_por_parcela.sql', import.meta.url);

    await consultar(readFileSync(archivo, 'utf8').split('--> statement-breakpoint')[0]!);

    expect(await baseDelCiclo(conCosechas.cicloId)).toBe('area_sembrada');
    expect(await baseDelCiclo(sinCosechas.cicloId)).toBeNull();
  });
});
