/**
 * CU-10 (respuesta del 2026-12-21 a los hallazgos de CU-8): el reporte da, solo con `costos.ver`, el peso de cada cosecha
 * recibida tras el cierre sobre lo cosechado del ciclo y señala las que pasan el umbral de subproducto importante.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const RUTA = '/api/cultivos/reportes/recibido-tras-el-cierre?desde=2026-01-01&hasta=2026-12-31';
const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let cicloId = '';
let bodegaId = '';

async function configurar(clave: string, valor: unknown): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/cultivos.cosechas.${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

/** Un ciclo perdido por completo y cerrado, al que después llega un rastrojo de 50 unidades a Q1.00. */
async function prepararCicloConRastrojo(): Promise<void> {
  const referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const articulo = (tipoDeInventario: 'producto_terminado' | 'materia_prima') =>
    crearArticuloDe(e.cuenta, referencias, { tipoDeInventario, manejaLotes: tipoDeInventario !== 'materia_prima' });
  const [maizId, rastrojoId, insumoId] = [
    await articulo('producto_terminado'),
    await articulo('producto_terminado'),
    await articulo('materia_prima'),
  ];
  await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [
      { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '10' },
      { articuloId: rastrojoId, papel: 'subproducto', cuentaEnProduccion: false, precioDeReferencia: '1' },
    ],
  });
  const parcelaId = await crearParcelaSembrable(e, { codigo: 'TC-1', uso: 'cultivo_anual' });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo: 'TC-CIC' }));
  cicloId = creado.cuerpo.id as string;
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos TC', orden: 1, activo: true });
  await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: rubro.cuerpo.id },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  const area = Number((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.parcelas[0].areaSembradaM2);
  await propietario.post('/api/cultivos/perdidas', {
    ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', porcentaje: '100', soporte: 'acta_notarial' },
    parcelas: [{ parcelaId, superficieM2: area.toFixed(2) }],
  });
  const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  await configurarTrasElCierre();
  const rastrojo = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-10-05', bodegaId },
    renglones: [{ articuloId: rastrojoId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(rastrojo.estado, JSON.stringify(rastrojo.cuerpo)).toBe(201);
}

async function configurarTrasElCierre(): Promise<void> {
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  await propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '4', nombre: 'Resultados', esDeDetalle: false, naturaleza: 'deudora', tipo: 'resultados' },
  });
  const cuentaDeIngresosId = await crearCuentaDeDetalle(propietario, {
    ...{ codigo: '4.9', nombre: 'Otros ingresos', resultados: true, naturaleza: 'acreedora' },
  });
  await configurar('subproducto_tras_cierre', 'otros_ingresos');
  await configurar('cuenta_otros_ingresos_subproductos', cuentaDeIngresosId);
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'propietariotrascierre', ['contabilidad']);
  propietario = e.cuenta.propietario;
  await prepararCicloConRastrojo();
});

afterEach(async () => {
  await entorno.soporte.delete('/api/configuracion/cultivos.cosechas.umbral_subproducto_importante?nivel=empresa');
});

describe('cosechas recibidas tras el cierre', () => {
  it('dan su valor neto, su peso sobre lo cosechado del ciclo y señalan la que pasa el umbral', async () => {
    const respuesta = await propietario.get(RUTA);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.filas).toEqual([
      expect.objectContaining({
        ciclo: 'TC-CIC',
        fecha: '2026-10-05',
        papel: 'subproducto',
        valorNeto: '50.00',
        valorDelCiclo: '50.00',
        porcentaje: '100.00',
        pasaElUmbral: 'Sí',
      }),
    ]);
    expect(respuesta.cuerpo.notas).toContain('Umbral: 10 %.');
  });

  it('con un umbral de 100 % la misma cosecha ya no lo pasa', async () => {
    await configurar('umbral_subproducto_importante', 100);

    const respuesta = await propietario.get(RUTA);

    expect(respuesta.cuerpo.filas[0]).toMatchObject({ porcentaje: '100.00', pasaElUmbral: 'No' });
    expect(respuesta.cuerpo.notas).toContain('Umbral: 100 %.');
  });

  it('sin costos.ver da 403 y quien ve otra localidad, con la bodega a la vista, no recibe la cosecha', async () => {
    const usuario = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Cierre', permisos });
    const sinCostos = await usuario('Sincostos', ['cultivos.reportes.ver']);
    const deOtraLocalidad = await usuario('Otralocalidad', [
      'cultivos.reportes.ver',
      'cultivos.costos.ver',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ]);
    const otraId = await crearLocalidadDePrueba(deOtraLocalidad, 'TC-OTRA');
    const usuarioId = (await deOtraLocalidad.get('/api/sesion')).cuerpo.usuario.id as string;
    const darAcceso = async (localidadIds: string[]) => {
      const respuestas = [
        await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds }),
        await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] }),
      ];
      expect(respuestas.map((r) => r.estado)).toEqual([200, 200]);
    };

    expect((await sinCostos.get(RUTA)).estado).toBe(403);
    await darAcceso([otraId]);
    const ajena = await deOtraLocalidad.get(RUTA);
    expect(ajena.estado).toBe(200);
    expect(ajena.cuerpo.filas).toEqual([]);
    await darAcceso([otraId, e.localidadId]);
    const conAcceso = await deOtraLocalidad.get(RUTA);
    expect(conAcceso.cuerpo.filas).toEqual([expect.objectContaining({ ciclo: 'TC-CIC', papel: 'subproducto' })]);
  });
});
