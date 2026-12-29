import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { ReglaDeNegocioInfringida } from '../modulos/core/compartido/dominio/errores.js';
import '../modulos/core/contratos/parcelas.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuerpoConHuecos, cuerpoDeDibujo } from './soporte/escenario-de-dibujos.js';
import {
  RUTA_DE_PARCELAS as RUTA,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let encargado: ClienteApi;
let propietario: pg.Client;
let localidadId: string;
let tipoId: string;
let contador = 0;
const vetados = new Set<string>();

class CicloAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_abierto';
}

const crearParcela = async () => {
  contador += 1;
  const creada = await cuenta.propietario.post(
    RUTA,
    cuerpoDeParcela({ localidadId, tipoId }, { codigo: `D-${contador}`, nombre: `Dibujada ${contador}` }),
  );
  return creada.cuerpo.id as string;
};
const dibujosDe = (id: string) => `${RUTA}/${id}/dibujos`;
const dibujar = (id: string, cambios: Record<string, unknown> = {}) =>
  cuenta.propietario.post(dibujosDe(id), cuerpoDeDibujo(cambios));

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con dibujos',
    usuario: 'propietariodibujos',
    modulos: ['terceros', 'parcelas'],
  });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ajena a los dibujos',
    usuario: 'propietarioajenodibujos',
    modulos: ['terceros', 'parcelas'],
  });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'DIB-1');
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Decaminar',
    permisos: ['parcelas.parcelas.ver', 'parcelas.dibujos.crear'],
  });
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
  mediador.escuchar('parcelas', 'parcelas.superficie_por_cambiar', async ({ parcelaId }) => {
    if (vetados.has(parcelaId)) throw new CicloAbierto('La parcela tiene un ciclo abierto.');
  });
});

afterAll(async () => {
  await propietario.end();
});

describe('dibujos por API', () => {
  it('guarda la forma sin mover la superficie; el primero queda en el plano', async () => {
    const id = await crearParcela();

    const primero = await dibujar(id);
    const segundo = await dibujar(id, { hechoEl: '2026-03-01' });
    const ficha = await cuenta.propietario.get(`${RUTA}/${id}`);

    expect(primero.estado).toBe(201);
    expect(primero.cuerpo.dibujos[0]).toMatchObject({ enElPlano: true, vertices: 4, precisionTipicaM: '5.0' });
    expect(segundo.cuerpo.dibujos.map((d: { enElPlano: boolean }) => d.enElPlano)).toEqual([false, true]);
    expect(ficha.cuerpo).toMatchObject({ superficieTotalM2: null, mediciones: [] });
  });

  it('la misma clave devuelve lo guardado; con otro contenido se rechaza', async () => {
    const id = await crearParcela();
    const cuerpo = cuerpoDeDibujo();

    await cuenta.propietario.post(dibujosDe(id), cuerpo);
    const repetido = await cuenta.propietario.post(dibujosDe(id), cuerpo);
    const distinto = await cuenta.propietario.post(dibujosDe(id), { ...cuerpo, hechoEl: '2026-01-05' });

    expect(repetido.estado).toBe(201);
    expect(repetido.cuerpo.dibujos).toHaveLength(1);
    expect(distinto.cuerpo.error.codigo).toBe('dibujo_repetido_con_otro_contenido');
  });

  it('elige el del plano y anula: nunca quedan dos en el plano y el anulado sale de él', async () => {
    const id = await crearParcela();
    await dibujar(id);
    const [segundo, primero] = (await dibujar(id, { hechoEl: '2026-03-01' })).cuerpo.dibujos;

    const elegido = await cuenta.propietario.post(`/api/parcelas/dibujos/${segundo.id}/en-el-plano`, {});
    const anulado = await cuenta.propietario.post(`/api/parcelas/dibujos/${segundo.id}/anular`, { motivo: 'error' });
    const deNuevo = await cuenta.propietario.post(`/api/parcelas/dibujos/${segundo.id}/en-el-plano`, {});

    expect(elegido.cuerpo.dibujos.map((d: { enElPlano: boolean }) => d.enElPlano)).toEqual([true, false]);
    expect(anulado.cuerpo.dibujos.map((d: { estado: string }) => d.estado)).toEqual(['anulado', 'vigente']);
    expect(anulado.cuerpo.dibujos.map((d: { enElPlano: boolean }) => d.enElPlano)).toEqual([false, false]);
    expect(deNuevo.cuerpo.error.codigo).toBe('dibujo_ya_anulado');
    const { rows } = await propietario.query<{ anterior: Record<string, unknown> }>(
      `select anterior from core.auditoria where recurso = 'parcelas.dibujos' and registro_id = $1`,
      [segundo.id],
    );
    expect(rows[0]!.anterior).not.toHaveProperty('geometria');
    expect(primero.enElPlano).toBe(true);
  });

  it('rechaza la forma cruzada y la fecha futura', async () => {
    const id = await crearParcela();
    const geometria = (cuerpoDeDibujo().geometria as number[][][][])[0]![0]!;
    const [a, b, c, d] = geometria;

    const cruzada = await dibujar(id, { geometria: [[[a, b, d, c]]] });
    const futura = await dibujar(id, { hechoEl: '2999-01-01' });

    expect(cruzada.cuerpo.error).toMatchObject({ codigo: 'dibujo_con_lados_cruzados' });
    expect(futura.cuerpo.error.codigo).toBe('dibujo_con_fecha_futura');
  });

  it('con dibujos vigentes no se elimina la parcela; con anulados sí, y su forma queda en la auditoría', async () => {
    const id = await crearParcela();
    const [dibujo] = (await dibujar(id)).cuerpo.dibujos;

    const conVigente = await cuenta.propietario.delete(`${RUTA}/${id}`);
    await cuenta.propietario.post(`/api/parcelas/dibujos/${dibujo.id}/anular`, { motivo: 'error' });
    const conAnulado = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(conVigente.cuerpo.error.codigo).toBe('parcela_con_registros');
    expect(conAnulado.estado).toBe(204);
    const { rows } = await propietario.query<{ anterior: { dibujos: unknown[] } }>(
      `select anterior from core.auditoria where recurso = 'parcelas.parcelas' and registro_id = $1`,
      [id],
    );
    expect(rows[0]!.anterior.dibujos[0]).toHaveProperty('geometria');
  });
});

describe('alcance, empresa y permisos de los dibujos', () => {
  it('ni otra cuenta ni quien no ve la localidad los ven o los cambian', async () => {
    const id = await crearParcela();
    const [dibujo] = (await dibujar(id)).cuerpo.dibujos;
    const respuestas = [
      await otraCuenta.propietario.get(dibujosDe(id)),
      await otraCuenta.propietario.post(`/api/parcelas/dibujos/${dibujo.id}/anular`, { motivo: 'x' }),
      await encargado.get(dibujosDe(id)),
      await encargado.post(dibujosDe(id), cuerpoDeDibujo()),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([404, 404, 404, 404]);
  });

  it('quien solo dibuja no anula ni registra mediciones', async () => {
    const id = await crearParcela();
    const [dibujo] = (await dibujar(id)).cuerpo.dibujos;

    const anular = await encargado.post(`/api/parcelas/dibujos/${dibujo.id}/anular`, { motivo: 'x' });
    const medir = await encargado.post(`${RUTA}/${id}/mediciones`, {});

    expect(anular.estado).toBe(403);
    expect([400, 403]).toContain(medir.estado);
  });

  it('la base no deja cambiar la forma ni tener dos en el plano', async () => {
    const { rows } = await propietario.query<{ privilegio: boolean; plano: boolean }>(
      `select has_column_privilege('arrancar_app', 'parcelas.dibujos', 'geometria', 'update')
                or has_column_privilege('arrancar_app', 'parcelas.dibujos', 'geometria_del_plano', 'update') as privilegio,
              has_column_privilege('arrancar_app', 'parcelas.dibujos', 'en_el_plano', 'update') as plano`,
    );
    expect(rows[0]).toEqual({ privilegio: false, plano: true });
  });
});

describe('de dibujo a medición', () => {
  const gps = (dibujoId: string | null, cambios: Record<string, unknown> = {}) =>
    cuerpoDeMedicion({
      vigenteDesde: '2026-03-01',
      fuente: 'gps',
      cantidadOriginal: '10000',
      unidadOriginal: 'm2',
      dibujoId,
      ...cambios,
    });
  const plano = cuerpoDeMedicion({ fuente: 'plano_topografico' });

  it('el GPS no reemplaza al plano sin confirmar; confirmado, queda ligado al dibujo', async () => {
    const id = await crearParcela();
    await cuenta.propietario.post(`${RUTA}/${id}/mediciones`, plano);
    const [dibujo] = (await dibujar(id)).cuerpo.dibujos;

    const sin = await cuenta.propietario.post(`${RUTA}/${id}/mediciones`, gps(dibujo.id));
    const con = await cuenta.propietario.post(`${RUTA}/${id}/mediciones`, gps(dibujo.id, { confirmaReemplazo: true }));
    const anular = await cuenta.propietario.post(`/api/parcelas/dibujos/${dibujo.id}/anular`, { motivo: 'x' });

    expect(sin.estado).toBe(409);
    expect(sin.cuerpo.error.codigo).toBe('medicion_reemplaza_plano');
    expect(con.cuerpo.mediciones[0]).toMatchObject({ fuente: 'gps', dibujoId: dibujo.id });
    expect(con.cuerpo.superficieTotalM2).toBe('10000.00');
    expect(anular.cuerpo.error.codigo).toBe('dibujo_usado_en_medicion');
  });

  it('el dibujo de otra parcela no sirve', async () => {
    const [una, otra] = [await crearParcela(), await crearParcela()];
    const [dibujo] = (await dibujar(una)).cuerpo.dibujos;

    const respuesta = await cuenta.propietario.post(`${RUTA}/${otra}/mediciones`, gps(dibujo.id));

    expect(respuesta.estado).toBe(404);
  });

  it('si un módulo de rubro rechaza la baja de la útil, el dibujo queda y la medición no', async () => {
    const id = await crearParcela();
    await cuenta.propietario.post(`${RUTA}/${id}/mediciones`, cuerpoDeMedicion({ fuente: 'gps' }));
    const [dibujo] = (await dibujar(id)).cuerpo.dibujos;
    vetados.add(id);

    const respuesta = await cuenta.propietario.post(`${RUTA}/${id}/mediciones`, gps(dibujo.id));
    const ficha = await cuenta.propietario.get(`${RUTA}/${id}`);
    const dibujos = await cuenta.propietario.get(dibujosDe(id));

    expect(respuesta.estado).toBe(422);
    expect(ficha.cuerpo.mediciones).toHaveLength(1);
    expect(dibujos.cuerpo.dibujos).toHaveLength(1);
  });
});

describe('plano de la finca', () => {
  const planoDe = (usuario: ClienteApi, id: string) => usuario.get(`/api/parcelas/plano?localidadId=${id}`);

  it('trae el dibujo elegido de cada parcela, las que faltan y las encimadas', async () => {
    const finca = await crearLocalidadDePrueba(cuenta.propietario, 'PLANO-1');
    const ids: string[] = [];
    for (const codigo of ['PL-1', 'PL-2', 'PL-3']) {
      const cuerpo = cuerpoDeParcela({ localidadId: finca, tipoId }, { codigo, nombre: codigo });
      ids.push((await cuenta.propietario.post(RUTA, cuerpo)).cuerpo.id);
    }
    await dibujar(ids[0]!);
    await dibujar(ids[1]!);

    const plano = await planoDe(cuenta.propietario, finca);

    expect(plano.cuerpo.parcelas.map((p: { codigo: string }) => p.codigo)).toEqual(['PL-1', 'PL-2']);
    expect(plano.cuerpo.parcelas[0]).toMatchObject({ caminada: true, usoVigente: null, nivel: 1 });
    expect(plano.cuerpo.sinDibujo.map((p: { codigo: string }) => p.codigo)).toEqual(['PL-3']);
    expect(plano.cuerpo.avisos).toEqual([{ parcelaId: ids[0], mensaje: 'PL-1 se encima con PL-2.' }]);
  });

  it('responde la forma guardada con tope de vértices, aunque la figura tenga huecos enredados', async () => {
    const finca = await crearLocalidadDePrueba(cuenta.propietario, 'PLANO-2');
    const cuerpo = cuerpoDeParcela({ localidadId: finca, tipoId }, { codigo: 'PL-H', nombre: 'Con huecos' });
    const id = (await cuenta.propietario.post(RUTA, cuerpo)).cuerpo.id as string;
    const guardado = await dibujar(id, cuerpoConHuecos);

    const [parcela] = (await planoDe(cuenta.propietario, finca)).cuerpo.parcelas;
    const anillos = parcela.geometria.coordinates.flat() as unknown[][];

    expect(guardado.cuerpo.dibujos[0].vertices).toBe(1992);
    expect(guardado.cuerpo.dibujos[0]).not.toHaveProperty('geometria');
    expect(guardado.cuerpo.dibujos[0].geometriaDelPlano).toEqual(parcela.geometria);
    expect(anillos).toHaveLength(5);
    expect(anillos.reduce((suma, anillo) => suma + anillo.length - 1, 0)).toBeLessThanOrEqual(210);
  });

  it('quien no ve la localidad, u otra cuenta, no recibe ninguna parcela', async () => {
    const id = await crearParcela();
    await dibujar(id);

    const delEncargado = await planoDe(encargado, localidadId);
    const deOtra = await planoDe(otraCuenta.propietario, localidadId);

    expect(delEncargado.cuerpo).toMatchObject({ parcelas: [], sinDibujo: [] });
    expect(deOtra.cuerpo).toMatchObject({ parcelas: [], sinDibujo: [] });
  });

  it('el plano tiene tope de consultas por minuto y por usuario', async () => {
    const estados: number[] = [];
    for (let i = 0; i < 11; i++) estados.push((await planoDe(encargado, localidadId)).estado);

    expect(estados.at(-1)).toBe(429);
    expect((await planoDe(cuenta.propietario, localidadId)).estado).toBe(200);
  });
});
