import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba, cuerpoDeParcela, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_REPORTES as RUTA, nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';
import { sinIdentificadores } from './soporte/sin-identificadores.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargadoDeA: ClienteApi;
let fincaA: string;
let fincaB: string;
let parcelaA: string;
let vacaVendida: string;
let vacaTrasladada: string;

const permisosDeLocalidades = [
  'empresas.localidades.ver',
  'empresas.localidades.crear',
  'empresas.tipos-de-localidad.ver',
];
const permisos = (...otros: string[]) => [
  ...['ganaderia.reportes.ver', 'ganaderia.animales.ver'],
  ...permisosDeLocalidades,
  ...otros,
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'ReportesCorr', usuario: 'propietarioreportescorr', modulos });
  encargadoDeA = await crearUsuarioConPermisos(entorno, cuenta, {
    ...{ nombres: 'Encargado', apellidos: 'Cerreccion' },
    permisos: permisos(),
  });
  fincaA = await crearLocalidadDePrueba(encargadoDeA, 'RC-A');
  fincaB = await crearLocalidadDePrueba(cuenta.propietario, 'RC-B');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  const parcela = await cuenta.propietario.post(
    '/api/parcelas/parcelas',
    cuerpoDeParcela({ localidadId: fincaA, tipoId }),
  );
  expect(parcela.estado).toBe(201);
  parcelaA = parcela.cuerpo.id as string;
});

describe('los indicadores reproductivos de un período pasado', () => {
  beforeAll(async () => {
    vacaVendida = await nuevoAnimalDeReporte(cuenta, fincaA, { fechaDeAlta: '2026-01-10' });
    const parto = await cuenta.propietario.post('/api/ganaderia/partos', {
      ...{ madreId: vacaVendida, fecha: '2026-03-01', tipo: 'normal' },
      crias: [{ sexo: 'hembra', arete: 'CRIA-RC-1' }],
    });
    expect(parto.estado).toBe(201);
    const venta = await cuenta.propietario.post('/api/ganaderia/ventas', {
      ...{ fecha: '2026-08-01', animalIds: [vacaVendida], cliente: 'Coyote', pesoTotalKg: '400' },
      ...{ precioPorKg: '12.50', precioTotal: '5000.00', moneda: 'GTQ' },
    });
    expect(venta.estado).toBe(201);
  });

  it('cuenta la vaca que ya se vendió y sus partos del período, no solo el hato de hoy', async () => {
    const respuesta = await encargadoDeA.get(`${RUTA}/indicadores-reproductivos?desde=2026-01-01&hasta=2026-06-30`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.porEspecie[0]).toMatchObject({ especie: 'bovino', vientres: 1, partosConCriaViva: 1 });
  });

  it('un período en que la vaca ya no estaba no la cuenta', async () => {
    const respuesta = await encargadoDeA.get(`${RUTA}/indicadores-reproductivos?desde=2026-09-01&hasta=2026-12-31`);

    expect(respuesta.cuerpo.porEspecie).toEqual([]);
  });

  it('por finca cuenta a la hembra en la finca donde estuvo, aunque hoy esté en otra', async () => {
    const deA = await cuenta.propietario.get(
      `${RUTA}/indicadores-reproductivos?desde=2026-01-01&hasta=2026-06-30&localidadId=${fincaA}`,
    );
    const deB = await cuenta.propietario.get(
      `${RUTA}/indicadores-reproductivos?desde=2026-01-01&hasta=2026-06-30&localidadId=${fincaB}`,
    );

    expect(deA.cuerpo.porEspecie[0]).toMatchObject({ vientres: 1 });
    expect(deB.cuerpo.porEspecie).toEqual([]);
  });
});

describe('la carga animal de una fecha pasada', () => {
  beforeAll(async () => {
    vacaTrasladada = await nuevoAnimalDeReporte(cuenta, fincaA, { fechaDeAlta: '2026-02-01', parcelaId: parcelaA });
    const traslado = await cuenta.propietario.post('/api/ganaderia/traslados', {
      fecha: '2026-09-01',
      animalIds: [vacaTrasladada],
      localidadDeDestinoId: fincaB,
    });
    expect(traslado.estado).toBe(201);
  });

  it('quien ve solo la finca de antes cuenta el animal que después se trasladó a una finca que no ve', async () => {
    const respuesta = await encargadoDeA.get(`${RUTA}/carga-animal?fecha=2026-06-01`);

    expect(respuesta.estado).toBe(200);
    const potrero = respuesta.cuerpo.fincas[0].potreros.find((p: { parcelaId: string }) => p.parcelaId === parcelaA);
    expect(potrero).toMatchObject({ cabezas: 1, especies: ['bovino'] });
    expect(respuesta.cuerpo.soloFincasAsignadas).toBe(true);
  });

  it('hoy el potrero ya no tiene el animal, y el filtro de especie deja solo esa especie', async () => {
    const hoy = await encargadoDeA.get(`${RUTA}/carga-animal?fecha=2026-10-01`);
    const otraEspecie = await encargadoDeA.get(`${RUTA}/carga-animal?fecha=2026-06-01&especie=ovino`);

    expect(hoy.cuerpo.fincas[0].potreros[0]).toMatchObject({ cabezas: 0 });
    expect(otraEspecie.cuerpo.fincas[0].potreros[0]).toMatchObject({ cabezas: 0, especies: [] });
  });
});

/** Un usuario con esos permisos, su finca y un animal comprado en ella (con un documento y un pesaje). */
async function usuarioConUnAnimalComprado(nombre: string, ...otros: string[]) {
  const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
    ...{ nombres: nombre, apellidos: 'Delkardex' },
    permisos: permisos(...otros),
  });
  const finca = await crearLocalidadDePrueba(usuario, `KR-${nombre.slice(0, 6)}`);
  const arete = `KRC-${nombre.slice(0, 6)}`;
  const compra = await cuenta.propietario.post('/api/ganaderia/compras', {
    ...{ fecha: '2026-03-01', localidadId: finca, proveedor: 'Finca Vecina', precioTotal: '9000.00' },
    ...{ moneda: 'GTQ', precioIncluyeIva: false },
    animales: [
      {
        ...{ arete, especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' },
        ...{ fechaDeNacimiento: '2025-03-01', fierroAjeno: 'Fierro X' },
      },
    ],
  });
  expect(compra.estado).toBe(201);
  const compraId = compra.cuerpo.compra.id as string;
  const documento = { clase: 'carta_de_venta', numero: 'CV-1', fecha: '2026-03-01', emitidoPor: 'Finca Vecina' };
  expect((await cuenta.propietario.post(`/api/ganaderia/compras/${compraId}/documentos`, documento)).estado).toBe(201);
  const buscado = await cuenta.propietario.get(`/api/ganaderia/animales?texto=${arete}`);
  const animalId = (buscado.cuerpo.datos ?? buscado.cuerpo)[0].id as string;
  const pesaje = { animalId, fecha: '2026-04-01', pesoKg: '350', metodo: 'bascula' };
  expect((await cuenta.propietario.post('/api/ganaderia/pesajes', pesaje)).estado).toBe(201);
  return { usuario, animalId, compraId };
}

describe('el kárdex y los permisos de cada sección', () => {
  it('el alta trae la compra con sus líneas y documentos a quien tiene compras.ver, con su precio', async () => {
    const { usuario, animalId, compraId } = await usuarioConUnAnimalComprado('ConCompras', 'ganaderia.compras.ver');

    const kardex = await usuario.get(`${RUTA}/kardex/${animalId}`);

    expect(kardex.estado).toBe(200);
    expect(kardex.cuerpo.compra.compra).toMatchObject({ id: compraId, proveedor: 'Finca Vecina' });
    expect(kardex.cuerpo.compra.documentos).toHaveLength(1);
    expect(kardex.cuerpo.compra).not.toHaveProperty('animales');
  });

  it('sin el .ver de cada recurso su sección sale vacía y se dice cuál faltó', async () => {
    const { usuario, animalId } = await usuarioConUnAnimalComprado('SoloAnimales');

    const kardex = await usuario.get(`${RUTA}/kardex/${animalId}`);

    expect(kardex.estado).toBe(200);
    expect(kardex.cuerpo).toMatchObject({ compra: null, pesajes: [], sanidad: [], bajas: [] });
    expect(kardex.cuerpo.seccionesSinPermiso.sort()).toEqual(['bajas', 'compra', 'pesajes', 'reproduccion', 'sanidad']);
    expect(sinIdentificadores(kardex.cuerpo)).not.toMatch(/precioTotal|9000/);
  });

  it('con pesajes.ver ve sus pesajes, y las demás secciones siguen cerradas', async () => {
    const { usuario, animalId } = await usuarioConUnAnimalComprado('ConPesajes', 'ganaderia.pesajes.ver');

    const kardex = await usuario.get(`${RUTA}/kardex/${animalId}`);

    expect(kardex.cuerpo.pesajes).toHaveLength(1);
    expect(kardex.cuerpo.seccionesSinPermiso).not.toContain('pesajes');
    expect(kardex.cuerpo.seccionesSinPermiso).toContain('bajas');
  });
});
