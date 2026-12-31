/** INV-DUENO: solo el dueño vigente nombrado por soporte actúa sin otra persona sobre el ajuste que él registró. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  AJUSTES,
  anularAjuste,
  prepararAjustes,
  registrarAjuste,
  type EscenarioDeAjustesApi,
  type LineaDePrueba,
} from './soporte/escenario-de-ajustes.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const MARCA = 'Aprobado por el dueño, sin otra persona';
const HECHO = 'Hecho por el dueño, sin otra persona';
const PUEDE = 'inventarios.ajustes.puede_aprobar_lo_propio';
const entorno = usarEntornoApi();
let a: EscenarioDeAjustesApi;
let empleado: ClienteApi;
let duenoId: string;
let hermanaId: string;
let contrasena = CONTRASENA_DE_PRUEBA;

beforeAll(async () => {
  a = await prepararAjustes(entorno, 'ajustesdeldueno');
  empleado = await crearUsuarioConPermisos(entorno, a.e.cuenta, {
    nombres: 'Trabaja solo',
    apellidos: 'Ajustes',
    permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.crear', 'inventarios.ajustes.aprobar'],
  });
  const id = (await empleado.get('/api/sesion')).cuerpo.usuario.id as string;
  await propietario().put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: [a.e.bodegaId] });
  duenoId = (await propietario().get('/api/sesion')).cuerpo.usuario.id as string;
  hermanaId = (await propietario().post('/api/empresas', { nombre: 'Hermana del dueño' })).cuerpo.id as string;
});

const propietario = () => a.e.cuenta.propietario;

const rutaDeDuenos = (empresaId: string) =>
  `/api/plataforma/cuentas/${a.e.cuenta.cuentaId}/empresas/${empresaId}/duenos`;

async function nombrarEn(empresaId: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const nombrado = await entorno.soporte.post(rutaDeDuenos(empresaId), {
    usuarioId: duenoId,
    motivo: 'Patente de comercio 7.',
  });
  expect(nombrado.estado, JSON.stringify(nombrado.cuerpo)).toBe(201);
}

/** El nombramiento vale cuando el dueño cambia él mismo su contraseña después de él. */
async function cambiarSuContrasena(): Promise<void> {
  const nueva = `${contrasena}-otra`;
  await propietario().put('/api/sesion/contrasena', { contrasena: nueva, contrasenaActual: contrasena });
  contrasena = nueva;
  await propietario().iniciarSesion(a.e.cuenta.usuario, nueva);
  await propietario().put('/api/sesion/empresa-activa', { empresaId: a.e.cuenta.empresaId });
}

async function registrado(cliente: ClienteApi, linea: Partial<LineaDePrueba> = {}): Promise<string> {
  const respuesta = await registrarAjuste(cliente, {
    bodegaId: a.e.bodegaId,
    fecha: '2026-03-28',
    lineas: [{ articuloId: a.e.articuloId, cantidad: '-1', ...linea }],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

const aprobar = (cliente: ClienteApi, ajusteId: string) =>
  cliente.post(`${AJUSTES}/${ajusteId}/aprobar`, { motivo: 'Trabajo solo' });

const puedeSegunLaSesion = async (cliente: ClienteApi) =>
  (await cliente.get('/api/sesion')).cuerpo.configuracion[PUEDE] ?? false;

const motivosAuditados = async (ajusteId: string) =>
  comoPropietario<{ motivo: string }>(
    `select motivo from core.auditoria where recurso = 'inventarios.ajustes' and registro_id = $1
       and motivo is not null order by creado_en`,
    [ajusteId],
  );

/** Más cargas a la vez que conexiones tiene el grupo: si la sesión tomara una segunda, se trabaría. */
async function cargarSesionALaVez(cliente: ClienteApi): Promise<void> {
  const respuestas = await Promise.all(Array.from({ length: 24 }, () => cliente.get('/api/sesion')));
  expect(respuestas.filter(({ estado }) => estado !== 200)).toEqual([]);
}

async function esperarRechazo(cliente: ClienteApi): Promise<void> {
  const ajusteId = await registrado(cliente);
  expect((await aprobar(cliente, ajusteId)).cuerpo.error.codigo).toBe('aprobar_lo_propio');
  expect(await puedeSegunLaSesion(cliente)).toBe(false);
}

describe('quién puede sin otra persona', () => {
  it('ni el empleado que trabaja solo ni el acceso total sin nombramiento', async () => {
    await esperarRechazo(empleado);
    await esperarRechazo(propietario());
    await cargarSesionALaVez(empleado);
  });

  it('el dueño de otra empresa tampoco', async () => {
    await nombrarEn(hermanaId);
    await cambiarSuContrasena();

    await esperarRechazo(propietario());
  });

  it('el dueño nombrado aprueba el suyo, queda marcado y auditado, y lo anula él', async () => {
    await nombrarEn(a.e.cuenta.empresaId);
    await cambiarSuContrasena();
    const ajusteId = await registrado(propietario());

    const sinMotivo = await propietario().post(`${AJUSTES}/${ajusteId}/aprobar`, {});
    const aprobado = await aprobar(propietario(), ajusteId);

    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_para_aprobar_lo_propio');
    expect(aprobado.cuerpo).toMatchObject({ estado: 'aprobado', autoaprobada: true, aprobadoPorElDueno: true });
    expect(await puedeSegunLaSesion(propietario())).toBe(true);
    await cargarSesionALaVez(propietario());
    expect((await anularAjuste(propietario(), ajusteId)).estado).toBe(200);
    expect(await motivosAuditados(ajusteId)).toEqual([
      { motivo: `${MARCA}. Trabajo solo` },
      { motivo: `${HECHO}. Se registró mal` },
    ]);
  });

  it('el dueño corrige el soporte e indica que no se factura', async () => {
    const acta = { soporteNumero: 'Acta 7', soporteFecha: '2026-03-28' };
    const ajusteId = await registrado(propietario(), { causa: 'caso_fortuito', soporteNumero: 'Acta 7' });
    const lineaId = (await aprobar(propietario(), ajusteId)).cuerpo.lineas[0].id as string;
    const imagen = await crearImagenPng(80, 60);
    const archivo = await propietario().subirImagen('POST', `${AJUSTES}/${ajusteId}/soportes`, imagen);
    const linea = `${AJUSTES}/${ajusteId}/lineas/${lineaId}`;

    await propietario().put(`${linea}/soporte-posterior`, { ...acta, soporteArchivoId: archivo.cuerpo.archivoId });
    const corregido = await propietario().post(`${linea}/corregir-soporte`, {
      ...acta,
      soporteNumero: 'Acta 8',
      motivo: 'Número mal escrito',
    });
    const sinFactura = await propietario().put(`${AJUSTES}/${ajusteId}/sin-factura`, {
      lineas: [lineaId],
      motivo: 'Caso fortuito con acta',
    });

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(sinFactura.estado, JSON.stringify(sinFactura.cuerpo)).toBe(200);
    const motivos = (await motivosAuditados(ajusteId)).map(({ motivo }) => motivo);
    expect(motivos).toEqual(
      expect.arrayContaining([`${HECHO}. Número mal escrito`, `${HECHO}. Caso fortuito con acta`]),
    );
  });

  it('retirado el nombramiento, ya no puede', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: a.e.cuenta.empresaId });
    const ruta = rutaDeDuenos(a.e.cuenta.empresaId);
    const [{ id }] = (await entorno.soporte.get(ruta)).cuerpo.duenos;
    await entorno.soporte.post(`${ruta}/${id}/retiro`, { motivo: 'Vendió la finca.' });

    await esperarRechazo(propietario());
  });
});
