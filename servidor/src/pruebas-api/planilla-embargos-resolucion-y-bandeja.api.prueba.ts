/**
 * PL-EMB-1 (§43.6): termina un embargo la resolución que de verdad ordena cesar y ya rige; quien decide lee la resolución
 * y las demás órdenes; y quien pidió retira lo suyo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { comoUsuario, insertar } from './soporte/transaccion-de-embargos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { empresaParaEmbargos, type EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

const entorno = usarEntornoApi();
let base: EmpresaParaEmbargos;
let primera: string;
let segunda: string;

beforeAll(async () => {
  base = await empresaParaEmbargos(entorno, 'Resolver bandeja');
  primera = (await base.registrar()).id;
  segunda = (await base.registrar({ expediente: '01234-2026-00002' })).id;
});

const codigoDe = (respuesta: { cuerpo: unknown }) => (respuesta.cuerpo as { error: { codigo: string } }).error.codigo;
const NO_PAGAR = { tipo: 'no_pagar', destinoDeLoRetenido: null, firmeza: null };
const registrar = (cambios: Record<string, unknown>) =>
  registrarLevantamiento(base.cuenta.propietario, primera, cambios);

describe('la resolución que termina', () => {
  it('una orden de no pagar no hace cesar nada, tampoco por SQL', async () => {
    const resolucionId = await registrar(NO_PAGAR);
    const respuesta = await base.pedir(primera, 'terminar', { resolucionId });
    const [orden] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string; creado_por: string }>(
      'select localidad_id, grupo_de_pago_id, creado_por from planilla.descuentos_programados where id = $1',
      [primera],
    );
    const escribir = comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, (sql) =>
      insertar(sql, 'autorizaciones_de_embargos', {
        empresa_id: base.cuenta.empresaId,
        descuento_id: primera,
        localidad_id: orden!.localidad_id,
        grupo_de_pago_id: orden!.grupo_de_pago_id,
        tipo: 'terminar',
        resolucion_id: resolucionId,
        cambio: JSON.stringify({ anterior: { estado: 'vigente' }, nuevo: { estado: 'terminado' } }),
        motivo: 'Escrita por fuera del caso de uso',
      }),
    );

    expect(codigoDe(respuesta)).toBe('resolucion_no_ordena_cesar');
    await expect(escribir).rejects.toThrow(/resolucion_no_ordena_cesar/);
  });

  it('un levantamiento con fecha futura todavía no rige', async () => {
    const resolucionId = await registrar({ dejaDeRetenerDesde: '2099-01-01' });

    const respuesta = await base.pedir(primera, 'terminar', { resolucionId });

    expect(codigoDe(respuesta)).toBe('resolucion_todavia_no_rige');
  });
});

describe('quien decide y quien pidió', () => {
  it('lee la resolución, la orden y las demás órdenes de la persona', async () => {
    const resolucionId = await registrar({ numero: 'L-77' });
    await base.pedir(primera, 'terminar', { resolucionId });
    const [solicitud] = await base.pendientes(primera);

    const detalle = await base.autorizador.get(`/api/planilla/autorizaciones-de-embargos/${solicitud!.id}`);

    expect(detalle.estado, JSON.stringify(detalle.cuerpo)).toBe(200);
    expect(detalle.cuerpo).toMatchObject({
      autorizacion: { id: solicitud!.id, tipo: 'terminar' },
      resolucion: { id: resolucionId, numero: 'L-77', tipo: 'levantamiento' },
      orden: { id: primera },
    });
    expect(detalle.cuerpo.otrasOrdenes.map((orden: { id: string }) => orden.id)).toEqual([segunda]);
  });

  it('quien pidió con solo editar descuentos retira su solicitud', async () => {
    const editor = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Solo',
      apellidos: 'Edita',
      permisos: [
        'planilla.descuentos.ver',
        'planilla.descuentos.editar',
        'planilla.embargos.ver',
        'planilla.montos.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const resolucionId = await registrarLevantamiento(editor, segunda);
    await editor.post(`${RUTA_DE_DESCUENTOS}/${segunda}/terminar`, { motivo: 'Lo levantó el juzgado', resolucionId });
    const [solicitud] = await base.pendientes(segunda);
    const ruta = `/api/planilla/autorizaciones-de-embargos/${solicitud!.id}/retirar`;

    const ajena = await base.autorizador.post(ruta, {});
    const propia = await editor.post(ruta, {});

    expect(codigoDe(ajena)).toBeDefined();
    expect(propia.estado, JSON.stringify(propia.cuerpo)).toBe(200);
    expect(propia.cuerpo.estado).toBe('retirada');
  });
});

describe('lo que las pantallas necesitan para no adivinar', () => {
  const resolucionesDe = (descuentoId: string) =>
    base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${descuentoId}/resoluciones`);

  it('las resoluciones de la orden dicen para qué sirve cada una', async () => {
    const tercera = (await base.registrar({ expediente: '01234-2026-00003' })).id;
    const noPagar = await registrarLevantamiento(base.cuenta.propietario, tercera, NO_PAGAR);
    const futura = await registrarLevantamiento(base.cuenta.propietario, tercera, {
      dejaDeRetenerDesde: '2099-01-01',
    });

    const respuesta = await resolucionesDe(tercera);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const porId = Object.fromEntries(respuesta.cuerpo.resoluciones.map((r: { id: string }) => [r.id, r]));
    expect(porId[noPagar]).toMatchObject({ sirveParaTerminar: false, sirveParaDevolver: false });
    expect(porId[futura]).toMatchObject({
      sirveParaTerminar: false,
      sirveParaDevolver: true,
      rigeDesdeLaFecha: '2099-01-01',
    });
    expect(respuesta.cuerpo).toMatchObject({ porSolicitar: '0.00', porReintegrar: '0.00', autorizadoPorUsted: false });
  });

  it('la bandeja nombra a la persona y a quien pidió, y dice lo que cada quien puede hacer', async () => {
    const cuarta = (await base.registrar({ expediente: '01234-2026-00004' })).id;
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, cuarta);
    await base.pedir(cuarta, 'terminar', { resolucionId });
    const ruta = '/api/planilla/autorizaciones-de-embargos?estado=solicitada';
    const laDe = async (cliente: typeof base.autorizador) =>
      (await cliente.get(ruta)).cuerpo.find((a: { descuentoId: string }) => a.descuentoId === cuarta);

    const ajena = await laDe(base.autorizador);
    const propia = await laDe(base.cuenta.propietario);

    expect(ajena).toMatchObject({ esMia: false, registreLaResolucion: false, expediente: '01234-2026-00004' });
    expect(ajena.trabajadorNombre).not.toBe('');
    expect(ajena.solicitadaPorNombre).not.toBe('');
    expect(propia).toMatchObject({ esMia: true, registreLaResolucion: true, sePuedeQuitar: false });
  });
});
