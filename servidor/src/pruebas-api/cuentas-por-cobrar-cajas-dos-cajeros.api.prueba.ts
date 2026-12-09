import { fijar } from './soporte/cuentas-por-cobrar-funciones.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const CAJAS = '/api/cuentas-por-cobrar/cajas';
const TURNOS = '/api/cuentas-por-cobrar/turnos';
const ACCESOS = `${CAJAS}/accesos`;
const PERMISOS_DEL_CAJERO = [
  'cuentas-por-cobrar.cajas.ver',
  'cuentas-por-cobrar.cajas.crear',
  'cuentas-por-cobrar.cajas.editar',
  'cuentas-por-cobrar.cajas.eliminar',
  'cuentas-por-cobrar.turnos.ver',
  'cuentas-por-cobrar.turnos.abrir',
];

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ana: ClienteApi;
let beto: ClienteApi;
let asignador: ClienteApi;
let idDeAna: string;
let idDeBeto: string;
let cajaDeAna: string;
let cajaDeBeto: string;
let directaId: string;

const idDe = async (cliente: ClienteApi) => (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
const idsDe = (respuesta: { cuerpo: unknown }) => (respuesta.cuerpo as Array<{ id: string }>).map((fila) => fila.id);
const caja = (nombre: string) => ({ nombre, localidadId: null, bodegaId: null, activa: true });
const abrir = (cliente: ClienteApi, cajaId: string, cambios: Record<string, unknown> = {}) =>
  cliente.post(TURNOS, { cajaId, fondoInicial: '100.00', ...cambios });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Dos cajeros',
    usuario: 'propietariodoscajeros',
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  await fijar(cuenta.empresaId, 'caja = true'); // encendida «de antes» de que exigiera Bancos
  const nuevo = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Cajero', permisos });
  ana = await nuevo('Ana', PERMISOS_DEL_CAJERO);
  beto = await nuevo('Beto', PERMISOS_DEL_CAJERO);
  asignador = await nuevo('Asigna', ['cuentas-por-cobrar.cajas.asignar']);
  [idDeAna, idDeBeto] = await Promise.all([idDe(ana), idDe(beto)]);
  cajaDeAna = (await ana.post(CAJAS, caja('Caja de Ana'))).cuerpo.id;
  cajaDeBeto = (await beto.post(CAJAS, caja('Caja de Beto'))).cuerpo.id;
  directaId = (
    await comoPropietario<{ id: string }>(
      `select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'`,
      [cuenta.empresaId],
    )
  )[0]!.id;
});

describe('dos cajeros: cada uno ve y usa solo su caja', () => {
  it('cada cajero lista su caja y la directa, nunca la del compañero', async () => {
    expect(idsDe(await ana.get(CAJAS)).sort()).toEqual([cajaDeAna, directaId].sort());
    expect(idsDe(await beto.get(CAJAS)).sort()).toEqual([cajaDeBeto, directaId].sort());
  });

  it('la caja del compañero responde 404 al leerla, editarla y eliminarla', async () => {
    const respuestas = await Promise.all([
      ana.get(`${CAJAS}/${cajaDeBeto}`),
      ana.put(`${CAJAS}/${cajaDeBeto}`, caja('Robada')),
      ana.delete(`${CAJAS}/${cajaDeBeto}`),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([404, 404, 404]);
    expect((await beto.get(`${CAJAS}/${cajaDeBeto}`)).cuerpo.nombre).toBe('Caja de Beto');
  });

  it('no se abre un turno en la caja del compañero y sus turnos no se ven', async () => {
    const turnoDeBeto = (await abrir(beto, cajaDeBeto)).cuerpo.id as string;

    const intento = await abrir(ana, cajaDeBeto);

    expect(intento.estado).toBe(404);
    expect(idsDe(await ana.get(TURNOS))).not.toContain(turnoDeBeto);
    expect((await ana.get(`${TURNOS}/${turnoDeBeto}`)).estado).toBe(404);
    expect(idsDe(await beto.get(TURNOS))).toContain(turnoDeBeto);
  });

  it('el filtro por caja no deja ver turnos de una caja ajena', async () => {
    const filtrados = await ana.get(`${TURNOS}?cajaId=${cajaDeBeto}`);

    expect(filtrados.estado).toBe(200);
    expect(filtrados.cuerpo).toEqual([]);
  });

  it('quien ve todas las cajas (el propietario) ve las dos y sus turnos', async () => {
    expect(idsDe(await cuenta.propietario.get(CAJAS))).toEqual(expect.arrayContaining([cajaDeAna, cajaDeBeto]));
    expect((await cuenta.propietario.get(`${TURNOS}?estado=abierto`)).cuerpo).toEqual(
      expect.arrayContaining([expect.objectContaining({ cajaId: cajaDeBeto })]),
    );
  });
});

describe('dos cajeros: la asignación de cajas', () => {
  it('al asignarle la caja de Ana, Beto la ve y puede abrir turno en ella', async () => {
    await asignador.put(`${ACCESOS}/${idDeBeto}`, { cajaIds: [cajaDeBeto, cajaDeAna] });

    expect(idsDe(await beto.get(CAJAS))).toContain(cajaDeAna);
    expect((await abrir(beto, cajaDeAna)).estado).toBe(201);
  });

  it('al quitarle el acceso deja de verla, aunque el turno siga abierto', async () => {
    await asignador.put(`${ACCESOS}/${idDeBeto}`, { cajaIds: [cajaDeBeto] });

    expect(idsDe(await beto.get(CAJAS))).not.toContain(cajaDeAna);
    expect((await beto.get(`${TURNOS}?cajaId=${cajaDeAna}`)).cuerpo).toEqual([]);
    expect((await ana.get(`${TURNOS}?cajaId=${cajaDeAna}&estado=abierto`)).cuerpo).toHaveLength(1);
  });
});

describe('un solo turno abierto por caja', () => {
  it('dos aperturas a la vez en la misma caja: una sola gana', async () => {
    const cajaId = (await ana.post(CAJAS, caja('Caja en carrera'))).cuerpo.id as string;

    const respuestas = await Promise.all([abrir(ana, cajaId), abrir(ana, cajaId), abrir(ana, cajaId)]);

    const estados = respuestas.map((r) => r.estado).sort();
    expect(estados.filter((estado) => estado === 201)).toHaveLength(1);
    expect(estados.filter((estado) => estado !== 201 && estado !== undefined)).toHaveLength(2);
    expect(respuestas.filter((r) => r.estado !== 201).every((r) => [409, 422].includes(r.estado))).toBe(true);
    const abiertos = await comoPropietario<{ n: string }>(
      `select count(*) n from cuentas_por_cobrar.turnos where caja_id = $1 and estado = 'abierto'`,
      [cajaId],
    );
    expect(abiertos[0]!.n).toBe('1');
  });

  it('el segundo turno en una caja ocupada responde turno_ya_abierto', async () => {
    const cajaId = (await beto.post(CAJAS, caja('Caja ocupada de Beto'))).cuerpo.id as string;
    await abrir(beto, cajaId);

    const segundo = await abrir(beto, cajaId);

    expect(segundo.estado).toBe(422);
    expect(segundo.cuerpo.error.codigo).toBe('turno_ya_abierto');
  });

  it('numera los turnos de la empresa sin repetir ni saltar', async () => {
    const numeros = await comoPropietario<{ numero: number }>(
      'select numero from cuentas_por_cobrar.turnos where empresa_id = $1 order by numero',
      [cuenta.empresaId],
    );

    expect(numeros.map((fila) => fila.numero)).toEqual(numeros.map((_, posicion) => posicion + 1));
  });
});

describe('abrir el turno a nombre de otra persona', () => {
  const hashDe = async (cajaId: string, responsableId: string, centavos: number) =>
    (await import('node:crypto'))
      .createHash('sha256')
      .update(['aceptar_turno', cajaId, responsableId, centavos].join('|'))
      .digest('hex');

  async function aceptacion(datos: { cajaId: string; hash: string; minutos?: number }): Promise<string> {
    const [fila] = await comoPropietario<{ id: string }>(
      `insert into cuentas_por_cobrar.autorizaciones_de_caja
         (empresa_id, caja_id, accion, hash_de_operacion, solicitada_por, autorizada_por, autoaprobada, expira_en)
       values ($1, $2, 'aceptar_turno', $3, $4, $5, false, now() + ($6 || ' minutes')::interval) returning id`,
      [cuenta.empresaId, datos.cajaId, datos.hash, idDeAna, idDeBeto, String(datos.minutos ?? 2)],
    );
    return fila!.id;
  }

  it('sin la aceptación de Beto no se abre; con ella sí, y no vale dos veces', async () => {
    const cajaId = (await ana.post(CAJAS, caja('Caja compartida'))).cuerpo.id as string;
    await asignador.put(`${ACCESOS}/${idDeBeto}`, { cajaIds: [cajaDeBeto, cajaId] });

    const sinAceptar = await abrir(ana, cajaId, { responsableId: idDeBeto });
    const autorizacionId = await aceptacion({ cajaId, hash: await hashDe(cajaId, idDeBeto, 10000) });
    const abierto = await abrir(ana, cajaId, { responsableId: idDeBeto, autorizacionId });
    await comoPropietario(
      `update cuentas_por_cobrar.turnos set estado = 'cerrado', cerrado_en = now(), foto_de_cierre = '{}' where id = $1`,
      [abierto.cuerpo.id],
    );
    const reusada = await abrir(ana, cajaId, { responsableId: idDeBeto, autorizacionId });

    expect(sinAceptar.cuerpo.error.codigo).toBe('autorizacion_requerida');
    expect(abierto.estado).toBe(201);
    expect(abierto.cuerpo).toMatchObject({ responsableId: idDeBeto, fondoInicial: '100.00' });
    expect(reusada.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });

  it('una aceptación vencida, de otro fondo o de otra caja no sirve', async () => {
    const cajaId = (await ana.post(CAJAS, caja('Caja con aceptaciones malas'))).cuerpo.id as string;
    await asignador.put(`${ACCESOS}/${idDeBeto}`, { cajaIds: [cajaDeBeto, cajaId] });
    const buena = await hashDe(cajaId, idDeBeto, 10000);
    const vencida = await aceptacion({ cajaId, hash: buena, minutos: -1 });
    const deOtroFondo = await aceptacion({ cajaId, hash: await hashDe(cajaId, idDeBeto, 99900) });
    const deOtraCaja = await aceptacion({ cajaId: cajaDeAna, hash: await hashDe(cajaDeAna, idDeBeto, 10000) });

    for (const autorizacionId of [vencida, deOtroFondo, deOtraCaja]) {
      const respuesta = await abrir(ana, cajaId, { responsableId: idDeBeto, autorizacionId });
      expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_invalida');
    }
  });

  it('el responsable debe usar la caja', async () => {
    const respuesta = await abrir(ana, (await ana.post(CAJAS, caja('Caja sin Beto'))).cuerpo.id, {
      responsableId: idDeBeto,
    });

    expect(respuesta.cuerpo.error.codigo).toBe('responsable_sin_acceso');
  });
});
