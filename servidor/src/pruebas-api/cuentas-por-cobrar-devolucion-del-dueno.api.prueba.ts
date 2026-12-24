/** CXC-DG §8: el dueño devuelve dinero recibido sin caja ni banco escribiendo otra vez su contraseña. */
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDelCobroDirecto } from '../modulos/cuentas-por-cobrar/dominio/cobros/controles-del-directo.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { esperarNoOpera, soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
const NUEVA = 'la-contrasena-del-dueno';
let e: EscenarioDeCobrosApi;
let duenoId: string;
let cajaId: string;
let cobroId: string;

const rutaDeDuenos = () =>
  `/api/plataforma/cuentas/${e.escenario.cuenta.cuentaId}/empresas/${e.escenario.cuenta.empresaId}/duenos`;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcdueno');
  const { usuario, empresaId } = e.escenario.cuenta;
  duenoId = (await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [usuario]))[0]!
    .id;
  cajaId = (await e.propietario.get(`${RUTA}/autorizaciones/caja`)).cuerpo.cajaId as string;
  const factura = await e.facturar('100.00');
  const aplicaciones = [{ cargoId: factura.id, monto: '100.00' }];
  const documentos = [{ cargoId: factura.id, montoCentavos: 10000 }];
  const hash = hashDelCobroDirecto({
    ...{ clienteId: e.clienteId, montoCentavos: 15000, medio: 'efectivo', fecha: HOY },
    documentos,
  });
  const [autorizacion] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.autorizaciones_de_caja
       (empresa_id, caja_id, accion, hash_de_operacion, solicitada_por, autorizada_por, autoaprobada, expira_en)
     values ($1, $2, 'cobro_directo_sobre_tope', $3, $4, $4, true, now() + interval '2 minutes') returning id`,
    [empresaId, cajaId, hash, duenoId],
  );
  const directo = { forma: 'directo', medio: 'efectivo', monto: '150.00', aplicaciones };
  const cobro = await e.cobrar({ ...directo, autorizacionId: autorizacion!.id });
  cobroId = cobro.cuerpo.id as string;
});

const devolucion = () => ({
  clienteId: e.clienteId,
  motivo: 'Pagó de más',
  medio: 'efectivo',
  recibidoPor: 'Juan Quiroa',
  origenes: [{ cobroId, monto: '10.00' }],
});

const autorizarse = (contrasena: string) =>
  e.propietario.post(`${RUTA}/autorizaciones`, {
    cajaId,
    accion: 'devolver_saldo_directo',
    usuario: e.escenario.cuenta.usuario,
    contrasena,
    devolucion: devolucion(),
  });

async function cambiarSuContrasena(): Promise<void> {
  await e.propietario.put('/api/sesion/contrasena', { contrasena: NUEVA, contrasenaActual: CONTRASENA_DE_PRUEBA });
  await e.propietario.iniciarSesion(e.escenario.cuenta.usuario, NUEVA);
  await e.propietario.get('/api/sesion');
}

describe('el dueño devuelve sin otra persona', () => {
  it('sin nombramiento, o antes de cambiar él su contraseña, sigue necesitando a otra persona', async () => {
    const sinNombrar = await autorizarse(CONTRASENA_DE_PRUEBA);
    await entorno.soporte.post(rutaDeDuenos(), { usuarioId: duenoId, motivo: 'Patente de comercio 9.' });
    const sinCambiar = await autorizarse(CONTRASENA_DE_PRUEBA);

    expect([sinNombrar.estado, sinCambiar.estado]).not.toContain(201);
    const sola = await e.propietario.post(`${RUTA}/devoluciones`, devolucion());
    expect(sola.cuerpo.error.codigo).toBe('devolucion_directa_sin_segunda_persona');
    expect(sola.cuerpo.error.detalles.puedeElDueno).toBeUndefined();
  });

  it('con su contraseña recién escrita la registra, queda marcada y sale en el reporte', async () => {
    await cambiarSuContrasena();
    const sinContrasena = await e.propietario.post(`${RUTA}/devoluciones`, devolucion());
    const mala = await autorizarse('otra-cualquiera');
    const buena = await autorizarse(NUEVA);
    expect(buena.estado, JSON.stringify(buena.cuerpo)).toBe(201);
    const autorizacionId = buena.cuerpo.autorizacionId as string;
    const hecha = await e.propietario.post(`${RUTA}/devoluciones`, { ...devolucion(), autorizacionId });
    const repetida = await e.propietario.post(`${RUTA}/devoluciones`, { ...devolucion(), autorizacionId });

    expect(sinContrasena.cuerpo.error.detalles.puedeElDueno).toBe(true);
    expect(mala.estado).not.toBe(201);
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    expect(hecha.cuerpo).toMatchObject({ laHizoElDueno: true, hojaArchivadaEn: null });
    expect(repetida.estado).not.toBe(201);
    const reporte = await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    expect(reporte.cuerpo.control).toMatchObject({
      devolucionesDelDueno: { cantidad: 1, total: '10.00' },
      sinHojaDelDueno: { cantidad: 1, total: '10.00' },
      sinHojaDeLosDemas: { cantidad: 0, total: '0.00' },
    });
  });

  it('su constancia lleva lo que se firma, la primera vez como original y luego como reimpresión', async () => {
    const [{ id }] = (await e.propietario.get(`${RUTA}/devoluciones`)).cuerpo.filas;
    const soporte = await soporteEn(entorno, e.escenario.cuenta.empresaId);
    // Soporte no la emite, así que el original sigue siendo de la empresa (`reimpresion: false` abajo).
    esperarNoOpera(await soporte.post(`${RUTA}/devoluciones/${id}/constancia`, {}));
    const primera = await e.propietario.post(`${RUTA}/devoluciones/${id}/constancia`, {});
    const segunda = await e.propietario.post(`${RUTA}/devoluciones/${id}/constancia`, {});

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
    expect(primera.cuerpo).toMatchObject({
      clienteNombre: 'Distribuidora Quiroa',
      montoEnLetras: 'Diez quetzales con 00/100',
      nombreDelClienteEsElActual: false,
      autorizadoPor: 'Dueño cobroscxcdueno',
      laHizoElDueno: true,
      anulada: false,
      reimpresion: false,
    });
    expect(segunda.cuerpo.reimpresion).toBe(true);
  });

  it('la hoja firmada se marca con quién y cuándo, y quitarla deja rastro', async () => {
    const [{ id }] = (await e.propietario.get(`${RUTA}/devoluciones`)).cuerpo.filas;
    const marcar = (archivada: boolean) =>
      e.propietario.put(`${RUTA}/devoluciones/${id}/hoja-archivada`, { archivada });
    const marcada = await marcar(true);
    const reporte = await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    const quitada = await marcar(false);
    const rastro = await comoPropietario(
      `select accion from core.auditoria where recurso = 'cuentas-por-cobrar.devoluciones' and registro_id = $1`,
      [id],
    );

    expect(marcada.cuerpo, JSON.stringify(marcada.cuerpo)).toMatchObject({
      hojaArchivadaPorNombre: 'Dueño cobroscxcdueno',
    });
    expect(marcada.cuerpo.hojaArchivadaEn).not.toBeNull();
    expect(reporte.cuerpo.control.sinHojaDelDueno).toEqual({ cantidad: 0, total: '0.00' });
    expect(quitada.cuerpo.hojaArchivadaEn).toBeNull();
    expect(rastro).toEqual([{ accion: 'quitar' }]);
  });

  it('retirado el nombramiento, ya no puede', async () => {
    const [{ id }] = (await entorno.soporte.get(rutaDeDuenos())).cuerpo.duenos;
    await entorno.soporte.post(`${rutaDeDuenos()}/${id}/retiro`, { motivo: 'Vendió la finca.' });

    expect((await autorizarse(NUEVA)).estado).not.toBe(201);
  });
});
