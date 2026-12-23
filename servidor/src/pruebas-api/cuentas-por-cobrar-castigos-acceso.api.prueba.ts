/** CXC-8, acceso y archivo: otra cuenta y otra empresa, cada permiso, la cartera apagada y el respaldo. */
import { beforeAll, describe, expect, it } from 'vitest';
import { hayQpdf } from '../modulos/core/archivos/pruebas/soporte-de-qpdf.js';
import { pdfDePrueba } from '../modulos/core/archivos/pruebas/pdfs-de-prueba.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { auditoriaDe, fijar } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { crearImagenPng, type Imagen } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
const CASTIGOS = `${RUTA}/castigos`;
let e: EscenarioDeCobrosApi;
let castigoId: string;
let recuperacionId: string;
let cargoId: string;

const ok = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'castigoacceso');
  cargoId = (await e.facturar('1120.00')).id;
  const solicitud = { cargoId, monto: '500.00', causa: 'otra', motivo: 'm', respaldo: 'r' };
  castigoId = ok(await e.propietario.post(CASTIGOS, solicitud), 201).id;
  const pedido = { monto: '100.00', motivo: 'Pagó' };
  const recuperado = ok(await e.propietario.post(`${CASTIGOS}/${castigoId}/recuperaciones`, pedido), 201);
  recuperacionId = recuperado.recuperaciones[0].id;
});

interface Objetivo {
  cargo: string;
  castigo: string;
  recuperacion: string;
}

/** Las nueve rutas, con el permiso que pide cada una. */
function rutas(quien: ClienteApi, { cargo, castigo, recuperacion }: Objetivo, archivo: Imagen) {
  const solicitud = { cargoId: cargo, monto: '1.00', causa: 'otra', motivo: 'm', respaldo: 'r' };
  const motivo = { motivo: 'm' };
  return [
    ['ver', () => quien.get(CASTIGOS)],
    ['ver', () => quien.get(`${CASTIGOS}/${castigo}`)],
    ['ver', () => quien.get(`${CASTIGOS}/${castigo}/archivo`)],
    ['crear', () => quien.get(`${CASTIGOS}/propuesta?cargoId=${cargo}`)],
    ['crear', () => quien.post(CASTIGOS, solicitud)],
    ['crear', () => quien.subirImagen('POST', `${CASTIGOS}/${castigo}/archivo`, archivo)],
    ['anular', () => quien.post(`${CASTIGOS}/${castigo}/anular`, motivo)],
    ['recuperar', () => quien.post(`${CASTIGOS}/${castigo}/recuperaciones`, { monto: '1.00', motivo: 'm' })],
    ['anular', () => quien.post(`${RUTA}/recuperaciones/${recuperacion}/anular`, motivo)],
  ] as const;
}

const foto = () =>
  comoPropietario<{ que: string }>(
    `select concat_ws(' ', estado, archivo_id, monto) as que from cuentas_por_cobrar.castigos where id = $1
     union all select concat_ws(' ', estado, monto) from cuentas_por_cobrar.recuperaciones where castigo_id = $1`,
    [castigoId],
  );

/** Con ids ajenos, todas responden 404 y la lista no muestra nada. */
async function noVeNada(quien: ClienteApi): Promise<void> {
  const antes = await foto();
  const objetivo = { cargo: cargoId, castigo: castigoId, recuperacion: recuperacionId };
  const [lista, ...demas] = rutas(quien, objetivo, await crearImagenPng());
  expect((await lista![1]()).cuerpo).toMatchObject({ filas: [], total: 0 });
  for (const [, pedir] of demas) expect((await pedir()).estado).toBe(404);
  expect(await foto()).toEqual(antes);
}

describe('otra cuenta y otra empresa', () => {
  it('otra cuenta no ve ni toca nada', async () => {
    const ajena = await darDeAltaCuenta(entorno, {
      nombre: 'castigoajeno',
      usuario: 'castigoajeno',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });
    await noVeNada(ajena.propietario);
  });

  it('otra empresa de la misma cuenta tampoco', async () => {
    const hermana = ok(await e.propietario.post('/api/empresas', { nombre: 'Hermana' }), 201);
    const otro = entorno.nuevoCliente();
    await otro.iniciarSesion('castigoacceso', CONTRASENA_DE_PRUEBA);
    await otro.get('/api/sesion');
    ok(await otro.put('/api/sesion/empresa-activa', { empresaId: hermana.id }));
    await noVeNada(otro);
  });
});

describe('cada permiso por separado', () => {
  it.each(['ver', 'crear', 'anular', 'recuperar'])('solo con «%s» las demás rutas responden 403', async (permiso) => {
    const usuario = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: `Persona ${permiso}`,
      apellidos: 'Castigos',
      permisos: [`cuentas-por-cobrar.castigos.${permiso}`],
    });
    const nada = { cargo: crypto.randomUUID(), castigo: crypto.randomUUID(), recuperacion: crypto.randomUUID() };
    for (const [pide, pedir] of rutas(usuario, nada, await crearImagenPng())) {
      const { estado } = await pedir();
      if (pide === permiso) expect(estado).not.toBe(403);
      else expect(estado).toBe(403);
    }
  });
});

const subir = (archivo: Imagen) => e.propietario.subirImagen('POST', `${CASTIGOS}/${castigoId}/archivo`, archivo);
const pdf = (contenido: Buffer): Imagen => ({ nombreArchivo: 'acta.pdf', tipoMime: 'application/pdf', contenido });
const archivoDelCastigo = async () =>
  (
    await comoPropietario<{ archivo_id: string }>('select archivo_id from cuentas_por_cobrar.castigos where id = $1', [
      castigoId,
    ])
  )[0]!.archivo_id;

describe('el archivo del respaldo', () => {
  it.skipIf(!hayQpdf)('rechaza un PDF con JavaScript y deja el anterior; al reemplazar queda su huella', async () => {
    ok(await subir(pdf(pdfDePrueba())));
    const anterior = await archivoDelCastigo();

    const conJs = pdfDePrueba({ catalogo: '/OpenAction << /S /JavaScript /JS (app.alert(1)) >>' });
    expect((await subir(pdf(conJs))).estado).toBe(400);
    expect(await archivoDelCastigo()).toBe(anterior);

    ok(await subir(pdf(pdfDePrueba({ paginas: 2 }))));
    const rastros = await auditoriaDe('cuentas-por-cobrar.castigos', e.escenario.cuenta.empresaId);
    expect(rastros.at(-1)!.anterior).toMatchObject({
      habiaArchivo: true,
      archivo: { huella: expect.any(String), nombre: 'acta.pdf', tipo: 'application/pdf' },
    });
  });
});

describe('cartera apagada', () => {
  it('no se recupera, ni se anula, ni se adjunta; se sigue viendo y abriendo el archivo', async () => {
    ok(await subir(await crearImagenPng()));
    const { empresaId } = e.escenario.cuenta;
    await fijar(empresaId, 'credito = false, cartera = false');

    const rechazadas = [
      await e.propietario.post(`${CASTIGOS}/${castigoId}/recuperaciones`, { monto: '1.00', motivo: 'm' }),
      await e.propietario.post(`${CASTIGOS}/${castigoId}/anular`, { motivo: 'm' }),
      await e.propietario.post(`${RUTA}/recuperaciones/${recuperacionId}/anular`, { motivo: 'm' }),
      await subir(await crearImagenPng()),
    ];

    for (const { cuerpo } of rechazadas) expect(cuerpo.error.codigo).toBe('cartera_no_disponible');
    ok(await e.propietario.get(`${CASTIGOS}/${castigoId}`));
    expect((await e.propietario.get(`${CASTIGOS}/${castigoId}/archivo`)).estado).toBe(200);
    await fijar(empresaId, 'credito = true, cartera = true');
  });
});
