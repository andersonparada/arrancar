import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_REPORTES as RUTA, filasDelExcel, nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let fincaA: string;
let fincaB: string;
let fincaAjena: string;
let animales: Record<string, string>;

const PERMISOS_DE_REPORTES = ['ganaderia.reportes.ver', 'ganaderia.reportes.exportar', 'ganaderia.animales.ver'];
const periodo = { desde: '2026-04-01', hasta: '2026-06-30' };

const consulta = (ruta: string, filtro: Record<string, string>, usuario: ClienteApi = cuenta.propietario) =>
  usuario.get(`${RUTA}/${ruta}?${new URLSearchParams(filtro).toString()}`);

const grupo = (
  cuerpo: { grupos: { propiedad: string; filas: Record<string, unknown>[]; total: Record<string, unknown> }[] },
  propiedad: string,
) => cuerpo.grupos.find((g) => g.propiedad === propiedad);

const fila = (g: ReturnType<typeof grupo>, categoria: string) => g?.filas.find((f) => f.categoria === categoria);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'ReportesHato', usuario: 'propietarioreporteshato', modulos });
  const permisos = [...PERMISOS_DE_REPORTES, 'empresas.localidades.ver', 'empresas.localidades.crear'];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    ...{ nombres: 'Enc', apellidos: 'Reportes' },
    permisos: [...permisos, 'empresas.tipos-de-localidad.ver'],
  });
  fincaA = await crearLocalidadDePrueba(cuenta.propietario, 'RH-A');
  fincaB = await crearLocalidadDePrueba(encargado, 'RH-B');
  fincaAjena = await crearLocalidadDePrueba(cuenta.propietario, 'RH-C');
  await cuenta.propietario.post('/api/ganaderia/establecimientos', {
    ...{ localidadId: fincaAjena, tenencia: 'ajena', titular: 'Don Mario', especies: ['bovino'] },
  });
  const nuevo = (cambios: Record<string, unknown>, finca = fincaA) => nuevoAnimalDeReporte(cuenta, finca, cambios);
  animales = {
    a1: await nuevo({ fechaDeAlta: '2026-01-10' }),
    a2: await nuevo({ fechaDeAlta: '2026-01-15', categoria: 'novilla', fechaDeNacimiento: '2025-01-01' }),
    a3: await nuevo({ fechaDeAlta: '2026-01-20' }),
    a4: await nuevo({ fechaDeAlta: '2026-02-01' }),
    a6: await nuevo({ fechaDeAlta: '2026-01-12', propiedad: 'de_tercero', propietario: 'Don Juan' }),
    a7: await nuevo({
      fechaDeAlta: '2026-01-12',
      propiedad: 'en_sociedad',
      propietario: 'Socio',
      porcentajePropio: '60',
    }),
    a8: await nuevo({ fechaDeAlta: '2026-02-10' }),
    a9: await nuevo({ fechaDeAlta: '2026-02-10' }, fincaAjena),
  };
  const post = (ruta: string, cuerpo: unknown) => cuenta.propietario.post(`/api/ganaderia/${ruta}`, cuerpo);
  const reclasificar = await post(`animales/${animales.a2}/reclasificaciones`, {
    ...{ categoria: 'vaca', proposito: 'cria', fecha: '2026-04-15' },
  });
  expect(reclasificar.estado).toBe(200);
  const trasladar = await post('traslados', {
    fecha: '2026-04-05',
    animalIds: [animales.a3],
    localidadDeDestinoId: fincaB,
  });
  expect(trasladar.estado).toBe(201);
  const otra = await nuevo({ fechaDeAlta: '2026-04-20', origen: 'otra', detalleDeOrigen: 'Regalo de un vecino' });
  animales.a5 = otra;
  const muerte = await post('bajas', {
    animalId: animales.a4,
    fecha: '2026-05-10',
    tipo: 'muerte',
    causa: 'enfermedad',
  });
  expect(muerte.estado).toBe(201);
  const venta = await post('ventas', {
    ...{ fecha: '2026-06-01', animalIds: [animales.a8], cliente: 'Coyote', pesoTotalKg: '400' },
    ...{ precioPorKg: '12.50', precioTotal: '5000.00', moneda: 'GTQ' },
  });
  expect(venta.estado).toBe(201);
});

describe('movimiento del hato por API', () => {
  it('el inicial más lo que entró y salió da el final, por categoría y separando lo ajeno', async () => {
    const respuesta = await consulta('movimiento-del-hato', periodo);

    expect(respuesta.estado).toBe(200);
    const propio = grupo(respuesta.cuerpo, 'propio');
    expect(fila(propio, 'vaca')).toMatchObject({
      ...{ inicial: 5, otrasAltas: 1, reclasificaciones: 1, traslados: 0, muertes: 1, ventas: 1 },
      ...{ final: 5, cuadra: true },
    });
    expect(fila(propio, 'novilla')).toMatchObject({ inicial: 1, reclasificaciones: -1, final: 0, cuadra: true });
    expect(propio?.total).toMatchObject({ inicial: 6, final: 5, cuadra: true });
    expect(fila(grupo(respuesta.cuerpo, 'en_sociedad'), 'vaca')).toMatchObject({ inicial: 1, final: 1 });
    expect(fila(grupo(respuesta.cuerpo, 'de_tercero'), 'vaca')).toMatchObject({ inicial: 1, final: 1 });
    expect(respuesta.cuerpo.soloFincasAsignadas).toBe(false);
  });

  it('por finca el traslado entre fincas sale de una y entra a la otra, y todo sigue cuadrando', async () => {
    const deA = await consulta('movimiento-del-hato', { ...periodo, localidadId: fincaA });
    const deB = await consulta('movimiento-del-hato', { ...periodo, localidadId: fincaB });

    expect(fila(grupo(deA.cuerpo, 'propio'), 'vaca')).toMatchObject({ traslados: -1, final: 3, cuadra: true });
    expect(fila(grupo(deB.cuerpo, 'propio'), 'vaca')).toMatchObject({
      inicial: 0,
      traslados: 1,
      final: 1,
      cuadra: true,
    });
  });

  it('rechaza un período al revés o de más de un año y una finca que no existe', async () => {
    const alReves = await consulta('movimiento-del-hato', { desde: '2026-06-30', hasta: '2026-04-01' });
    const largo = await consulta('movimiento-del-hato', { desde: '2025-01-01', hasta: '2026-06-30' });
    const sinFinca = await consulta('movimiento-del-hato', { ...periodo, localidadId: crypto.randomUUID() });

    expect([alReves.estado, largo.estado, sinFinca.estado]).toEqual([400, 400, 404]);
    expect(alReves.cuerpo.error.codigo).toBe('reporte_invalido');
  });

  it('un encargado solo ve su finca, con el aviso de alcance, y la finca de otro es como si no existiera', async () => {
    const propio = await consulta('movimiento-del-hato', periodo, encargado);
    const ajena = await consulta('movimiento-del-hato', { ...periodo, localidadId: fincaA }, encargado);

    expect(propio.estado).toBe(200);
    expect(propio.cuerpo.soloFincasAsignadas).toBe(true);
    expect(fila(grupo(propio.cuerpo, 'propio'), 'vaca')).toMatchObject({ traslados: 1 });
    expect(grupo(propio.cuerpo, 'de_tercero')).toBeUndefined();
    expect(ajena.estado).toBe(404);
  });
});

describe('existencias, mortalidad y exportación por API', () => {
  it('las existencias suman lo propio en finca ajena al total propio y separan lo de sociedad y lo ajeno', async () => {
    const respuesta = await consulta('existencias', { fecha: '2026-06-30' });

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.totales).toEqual({ propias: 5, enSociedad: 1, enFincaAjena: 1, ajenoEnLaFinca: 1 });
    expect(respuesta.cuerpo.enFincaAjena[0]).toMatchObject({ categoria: 'vaca', proposito: 'cria' });
    expect(respuesta.cuerpo.enSociedad[0]).toMatchObject({ porcentajePropio: '60.00' });
    expect(respuesta.cuerpo.aviso).toContain('fuera del sistema');
  });

  it('las existencias a una fecha pasada respetan el alta y la baja de ese día', async () => {
    const antes = await consulta('existencias', { fecha: '2026-05-09', localidadId: fincaA });
    const despues = await consulta('existencias', { fecha: '2026-05-10', localidadId: fincaA });

    expect(antes.cuerpo.totales.propias - despues.cuerpo.totales.propias).toBe(1);
  });

  it('la mortalidad lleva el porcentaje sobre las que estaban o entraron, por causa', async () => {
    const respuesta = await consulta('mortalidad', periodo);

    const filas = grupo(respuesta.cuerpo, 'propio')?.filas;
    expect(filas?.[0]).toMatchObject({
      categoria: 'vaca',
      causa: null,
      muertes: 1,
      // Las 5 del inicio, la novilla que pasó a vaca y la otra alta; el traslado entre fincas no suma.
      cabezasQueEstuvieron: 7,
      porcentaje: 14.29,
    });
    expect(filas?.[1]).toMatchObject({ causa: 'enfermedad', muertes: 1 });
  });

  it('exporta el movimiento a Excel con el total, y el Excel del encargado lleva su nota de alcance', async () => {
    const completo = await cuenta.propietario.get(
      `${RUTA}/movimiento-del-hato/exportar?desde=2026-04-01&hasta=2026-06-30`,
    );
    const delEncargado = await encargado.get(`${RUTA}/movimiento-del-hato/exportar?desde=2026-04-01&hasta=2026-06-30`);

    const { encabezados, filas } = await filasDelExcel(completo.cuerpo);
    expect(encabezados).toContain('Traslados entre fincas');
    expect(filas.some((f) => f.includes('TOTAL'))).toBe(true);
    const nota = (await filasDelExcel(delEncargado.cuerpo)).filas.some((f) => f.includes('Solo las fincas asignadas'));
    expect(nota).toBe(true);
  });
});

describe('un animal que cambia varias cosas el mismo día', () => {
  it('un día que cambia categoría y finca del mismo animal sigue cuadrando por finca', async () => {
    const otro = await nuevoAnimalDeReporte(cuenta, fincaA, {
      fechaDeAlta: '2026-01-05',
      categoria: 'novilla',
      fechaDeNacimiento: '2025-01-01',
    });
    await cuenta.propietario.post(`/api/ganaderia/animales/${otro}/reclasificaciones`, {
      ...{ categoria: 'vaca', proposito: 'cria', fecha: '2026-05-20' },
    });
    await cuenta.propietario.post('/api/ganaderia/traslados', {
      fecha: '2026-05-20',
      animalIds: [otro],
      localidadDeDestinoId: fincaB,
    });

    for (const localidadId of [fincaA, fincaB]) {
      const respuesta = await consulta('movimiento-del-hato', { ...periodo, localidadId });
      expect(grupo(respuesta.cuerpo, 'propio')?.total.cuadra).toBe(true);
    }
  });
});
