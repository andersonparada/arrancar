/** Completar después el soporte de un faltante ya aprobado (CT-INV-b), con la base real y sus disparadores. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { entrada, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let aprobador: ClienteApi;

const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const rutaPosterior = (ajusteId: string, lineaId: string, numero = '') =>
  `${AJUSTES}/${ajusteId}/lineas/${lineaId}/soporte-posterior${numero && `?soporteNumero=${numero}`}`;

async function faltanteAprobado() {
  const registrado = await registrarAjuste(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: e.articuloId, cantidad: '-1', causa: 'robo_o_hurto' }],
  });
  const ajusteId = registrado.cuerpo.id as string;
  const aprobado = await aprobarAjuste(aprobador, ajusteId);
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
  return { ajusteId, lineaId: registrado.cuerpo.lineas[0].id as string };
}

beforeAll(async () => {
  e = await prepararKardex(entorno, 'soporteposterior');
  await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  aprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Completa soportes',
    apellidos: 'Ajustes',
    permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
  });
});

describe('soporte que llega después', () => {
  it('pide el número, guarda el archivo y solo se hace una vez', async () => {
    const { ajusteId, lineaId } = await faltanteAprobado();
    const png = await crearImagenPng();

    const sinNumero = await aprobador.subirImagen('POST', rutaPosterior(ajusteId, lineaId), png);
    const completado = await aprobador.subirImagen('POST', rutaPosterior(ajusteId, lineaId, 'MP-7'), png);
    const otraVez = await aprobador.subirImagen('POST', rutaPosterior(ajusteId, lineaId, 'MP-8'), png);

    expect(codigo(sinNumero)).toBe('soporte_no_completable');
    expect(completado.estado, JSON.stringify(completado.cuerpo)).toBe(200);
    expect(completado.cuerpo.lineas[0]).toMatchObject({ tieneArchivo: true, soporteNumero: 'MP-7' });
    expect(codigo(otraVez)).toBe('soporte_no_completable');
    const eventos = await comoPropietario<{ total: string }>(
      `select count(*) as total from core.registro_de_eventos
        where empresa_id = $1 and nombre = 'inventarios.soporte_de_faltante_completado'`,
      [e.cuenta.empresaId],
    );
    expect(Number(eventos[0]!.total)).toBe(1);
  });

  it('dos a la vez: solo uno lo completa', async () => {
    const { ajusteId, lineaId } = await faltanteAprobado();
    const png = await crearImagenPng();

    const respuestas = await Promise.all(
      ['A-1', 'A-2'].map((n) => aprobador.subirImagen('POST', rutaPosterior(ajusteId, lineaId, n), png)),
    );

    expect(respuestas.map((r) => r.estado).sort()).toEqual([200, 409]);
  });

  it('sin el permiso de aprobar no se puede', async () => {
    const { ajusteId, lineaId } = await faltanteAprobado();
    const soloVe = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Solo ve',
      apellidos: 'Posterior',
      permisos: ['inventarios.ajustes.ver', 'inventarios.bodegas.ver-todas'],
    });

    const respuesta = await soloVe.subirImagen('POST', rutaPosterior(ajusteId, lineaId, 'X'), await crearImagenPng());

    expect(respuesta.estado).toBe(403);
  });
});
