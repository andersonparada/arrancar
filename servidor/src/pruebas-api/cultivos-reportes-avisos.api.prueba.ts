/**
 * CU-10 (respuesta del 2026-12-21 a los hallazgos de la revisión): lo que los reportes dejan a la vista con filas reales:
 * las líneas del período sin asignar (Libro de compras y Bancos), las cosechas dentro de la carencia y, en la
 * conciliación de insumos, solo lo de Cultivos contra lo aplicado y, aparte, las otras salidas de esos insumos, todo por localidad.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarEgreso,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada, salida } from './soporte/escenario-de-kardex.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let propietario: ClienteApi;
let bodegaId = '';
let insumoId = '';
let cicloId = '';
let referencias: Awaited<ReturnType<typeof crearReferencias>>;

const reporte = (clave: string) => leerReporte(clave, propietario);
const seccion = async (clave: string, de: string) => (await reporte(clave)).secciones.find((s) => s.clave === de)!;

/** Un insumo con carencia de 15 días, un ciclo con una aplicación el 10 de mayo y una cosecha el 15 (dentro de la carencia). */
async function sembrarYAplicar(): Promise<void> {
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  insumoId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await propietario.put(`/api/cultivos/datos-de-insumos/${insumoId}`, {
    ingredienteActivo: 'Glifosato',
    diasDeCarencia: 15,
  });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const maizId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  await propietario.put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: 'AV-1', uso: 'cultivo_anual' });
  cicloId = (await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e.siembras, parcelaId, { codigo: 'AV-CIC' }))).cuerpo
    .id;
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: e.rubroId },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-05-15', bodegaId },
    renglones: [{ articuloId: maizId, cantidad: '10', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'avisosreportes');
  propietario = propietarioDe(e);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  await sembrarYAplicar();
});

describe('líneas del período sin asignar', () => {
  it('la factura y el egreso sin asignar salen en cultivos en proceso y en la rentabilidad, y asignar los baja', async () => {
    const { lineaId } = await registrarFactura(e, { fechaEmision: '2026-06-15', fechaRecepcion: '2026-06-15' });
    const movimientoId = await registrarEgreso(e, '250.00');

    for (const clave of ['cultivos-en-proceso', 'rentabilidad']) {
      const filas = (await seccion(clave, 'sin-asignar')).filas;
      expect(filas, clave).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ origen: 'Libro de compras', concepto: 'Fletes', porAsignar: '1000.00' }),
          expect.objectContaining({ origen: 'Bancos', tercero: 'Transportista', porAsignar: '250.00' }),
        ]),
      );
    }
    const asignada = await propietario.post(
      RUTA_DE_ASIGNACIONES,
      cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, cicloId, monto: '1000.00' }),
    );
    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
    const despues = (await seccion('cultivos-en-proceso', 'sin-asignar')).filas;
    expect(despues.map((f) => f.origen)).toEqual(['Bancos']);
    expect(movimientoId).toBeTruthy();
  });
});

describe('cosechas dentro de la carencia', () => {
  it('el registro de aplicaciones lista la cosecha hecha antes de terminar la carencia', async () => {
    const dentro = await seccion('registro-de-aplicaciones', 'cosechas-en-carencia');

    expect(dentro.filas).toEqual([expect.objectContaining({ ciclo: 'AV-CIC', fecha: '2026-05-15', cosecha: '1' })]);
    const aplicaciones = (await reporte('registro-de-aplicaciones')).filas;
    expect(aplicaciones).toEqual([expect.objectContaining({ ciclo: 'AV-CIC', carenciaHasta: '2026-05-25' })]);
  });
});

describe('conciliación de insumos', () => {
  const salirAProduccion = (modulo: string, cantidad: string) =>
    operadorDeLaCuenta(e.siembras.cuenta).then((operador) =>
      mediador.enviar(operador, 'inventarios.registrar_salida_a_produccion', {
        origen: { modulo, documentoId: crypto.randomUUID() },
        ...{ bodegaId, fecha: '2026-05-12' },
        renglones: [{ articuloId: insumoId, cantidad }],
      }),
    );

  it('compara lo aplicado solo con las salidas de Cultivos: las de otro módulo no son diferencia', async () => {
    await salirAProduccion('ganaderia', '3');

    const mayo = (await reporte('conciliacion-de-insumos')).filas.filter((f) => f.mes === '2026-05-01');

    expect(mayo).toEqual([expect.objectContaining({ aplicado: '10.0000', salido: '10.0000', diferencia: '0.0000' })]);
  });

  it('otras salidas de estos insumos: el consumo manual sale aparte y no es diferencia; el de otro módulo no sale', async () => {
    await comoPropietario('update inventarios.bodegas set localidad_id = $2 where id = $1', [
      bodegaId,
      e.siembras.localidadId,
    ]);
    const manual = await salida(
      propietario,
      { referencias },
      {
        ...{ bodegaId, fecha: '2026-05-13' },
        renglones: [{ articuloId: insumoId, cantidad: '2' }],
      },
    );
    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);
    const deGanaderia = await operadorDeLaCuenta(e.siembras.cuenta).then((operador) =>
      mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
        origen: { modulo: 'ganaderia', documentoId: crypto.randomUUID() },
        ...{ bodegaId, fecha: '2026-05-14' },
        renglones: [{ articuloId: insumoId, cantidad: '1' }],
      }),
    );
    expect(deGanaderia.documentoId).toBeTruthy();

    const conciliacion = await reporte('conciliacion-de-insumos');

    const otras = conciliacion.secciones.find((s) => s.clave === 'otras-salidas-de-insumos')!;
    expect(otras.filas).toEqual([expect.objectContaining({ mes: '2026-05-01', cantidad: '2.0000' })]);
    expect(otras.notas.join(' ')).toContain('No es diferencia');
    expect(conciliacion.filas.filter((f) => f.mes === '2026-05-01')).toEqual([
      expect.objectContaining({ aplicado: '10.0000', salido: '10.0000', diferencia: '0.0000' }),
    ]);
  });

  it('quien ve las bodegas pero otra localidad no recibe ni las salidas ni las otras salidas de la finca', async () => {
    const otro = await crearUsuarioConPermisos(entorno, e.siembras.cuenta, {
      ...{ nombres: 'Otralocalidad', apellidos: 'Conciliacion' },
      permisos: ['cultivos.reportes.ver'],
    });
    const usuarioId = (await otro.get('/api/sesion')).cuerpo.usuario.id as string;
    const localidades = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [await crearLocalidadDePrueba(propietario, 'CON-2')],
    });
    const bodegas = await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
    expect([localidades.estado, bodegas.estado]).toEqual([200, 200]);

    const visto = await leerReporte('conciliacion-de-insumos', otro);

    expect(visto.filas).toEqual([]);
    expect(visto.secciones.flatMap((s) => s.filas)).toEqual([]);
    await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [e.siembras.localidadId] });
    const conLaLocalidad = await leerReporte('conciliacion-de-insumos', otro);
    expect(conLaLocalidad.filas.length).toBeGreaterThan(0);
    expect(conLaLocalidad.secciones.flatMap((s) => s.filas)).toHaveLength(1);
  });
});
