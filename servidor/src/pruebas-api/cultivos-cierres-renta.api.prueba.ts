/**
 * CU-8, correcciones de la revisión: la renta en porcentaje al cerrar (exceso, faltante y contrato sin devengo, en
 * `automatico` y `exigir_manual`), la pérdida total sin cosecha, la reapertura que revierte el ajuste, anular una cosecha
 * con renta devengada y el cierre visto desde otra localidad y otra empresa.
 */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bdPropietario } from '../modulos/core/base-datos/sembrado-de-prueba.soporte.js';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';

const COSECHAS = '/api/cultivos/cosechas';
const PORCENTAJE = 'cultivos.renta_en_especie.porcentaje';
const AJUSTE = 'cultivos.renta_en_especie.ajuste_al_cerrar';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let contraparteId = '';

const propietario = () => propietarioDe(e);

async function fijar(clave: string, valor: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

const porcentaje = () =>
  cicloConContratoDe(e, contraparteId, {
    formaDeRenta: 'especie_porcentaje',
    periodicidad: 'por_cosecha',
    cantidadPorPeriodo: null,
    porcentajeDeCosecha: '20',
  });

const devengar = (contratoId: string, cicloId: string, cantidad: string) =>
  propietario().post(
    `${RUTA}/renta-en-especie`,
    cuerpoDeRentaDe(e, { contratoId, articuloId, cicloId }, { cantidad, valorUnitario: '2.00' }),
  );

const cosechar = async (cicloId: string, cantidad: string) => {
  const cosecha = await propietario().post(COSECHAS, {
    cicloId,
    fecha: '2026-05-20',
    bodegaId,
    renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return cosecha.cuerpo.id as string;
};

const cerrar = (cicloId: string, cuerpo: Record<string, unknown> = {}) =>
  propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, cuerpo);
const filasDe = async (cicloId: string) =>
  (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as { origen: string; monto: string }[];
const montoDe = async (cicloId: string, origen: string) =>
  (await filasDe(cicloId)).filter((f) => f.origen === origen).reduce((suma, f) => suma + Number(f.monto), 0);

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'cierrerenta');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Tierra, S. A.');
  await fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
});

afterAll(async () => {
  for (const clave of [PORCENTAJE, AJUSTE])
    await entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa&motivo=Limpieza`);
});

describe('el ajuste de la renta al cerrar', () => {
  it('lo devengado de más se revierte antes de liquidar y la reapertura lo anula', async () => {
    const { cicloId, contratoId } = await porcentaje();
    await cosechar(cicloId, '100');
    expect((await devengar(contratoId, cicloId, '30')).estado).toBe(201);

    const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});
    const cierre = await cerrar(cicloId);

    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(propuesta.cuerpo.ajustesDeRenta).toMatchObject([
      { sentido: 'revertir', cantidad: '-10.0000', monto: '-20.00', numeroDeContrato: expect.any(Number) },
    ]);
    expect(propuesta.cuerpo.ajustesDeRenta[0].unidad).toEqual(expect.any(String));
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([
      { monto: '-20.00', numeroDeContrato: expect.any(Number), articuloNombre: expect.any(String) },
    ]);
    expect(await montoDe(cicloId, 'ajuste_de_renta')).toBe(-20);

    const reabierto = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Corregir' });

    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await montoDe(cicloId, 'ajuste_de_renta')).toBe(0);
  });

  it('lo que falta se propone completo y se puede bajar con motivo; un contrato sin devengo también entra', async () => {
    const rubro = await propietario().post('/api/cultivos/rubros', { nombre: 'Arrendamiento', orden: 9, activo: true });
    expect(rubro.estado, JSON.stringify(rubro.cuerpo)).toBe(201);
    const { cicloId } = await porcentaje();
    await cosechar(cicloId, '100');

    const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});
    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    const { contratoId } = propuesta.cuerpo.ajustesDeRenta[0];
    const bajado = await cerrar(cicloId, {
      ajustesDeRenta: [{ contratoId, cantidad: '5', motivo: 'Aceptó menos' }],
    });

    expect(bajado.estado, JSON.stringify(bajado.cuerpo)).toBe(200);
    expect(bajado.cuerpo.cierre.ajustesDeRenta).toMatchObject([
      { sentido: 'devengar', cantidad: '5.0000', cantidadPropuesta: '20.0000', motivo: 'Aceptó menos' },
    ]);
    expect(await montoDe(cicloId, 'ajuste_de_renta')).toBe(10);
  });

  it('la propuesta nombra al arrendante y manda los días del devengo antiguo', async () => {
    const { cicloId } = await porcentaje();
    await cosechar(cicloId, '100');

    const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});

    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(propuesta.cuerpo.diasParaDevengoAntiguo).toBe(90);
    expect(propuesta.cuerpo.ajustesDeRenta[0]).toMatchObject({
      arrendante: 'Dueño de la Tierra, S. A.',
      numeroDeContrato: expect.any(Number),
    });
  });

  it('el cierre guardado conserva el porcentaje con que se cerró aunque el contrato cambie', async () => {
    const { cicloId, contratoId } = await porcentaje();
    await cosechar(cicloId, '100');
    const cierre = await cerrar(cicloId);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    await bdPropietario.execute(sql`update parcelas.contratos set porcentaje_de_cosecha = 35 where id = ${contratoId}`);
    const guardado = await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/cierre`);

    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(200);
    expect(Number(guardado.cuerpo.ajustesDeRenta[0].porcentaje)).toBe(20);
  });

  it('con exigir_manual rechaza el cierre mientras haya diferencia', async () => {
    await fijar(AJUSTE, 'exigir_manual');
    const { cicloId } = await porcentaje();
    await cosechar(cicloId, '100');

    const rechazado = await cerrar(cicloId);
    await fijar(AJUSTE, 'automatico');

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe('renta_por_ajustar_al_cerrar');
  });
});

describe('anular una cosecha con renta devengada', () => {
  it('con renta a la cosecha no se anula si lo devengado pasaría del tope sin ella', async () => {
    await fijar(PORCENTAJE, 'a_la_cosecha');
    const { cicloId, contratoId } = await porcentaje();
    const primera = await cosechar(cicloId, '100');
    await cosechar(cicloId, '50');
    expect((await devengar(contratoId, cicloId, '25')).estado).toBe(201);

    const rechazada = await propietario().post(`${COSECHAS}/${primera}/anular`, { motivo: 'Error de báscula' });
    const antes = await propietario().get(`${COSECHAS}/${primera}`);

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('cosecha_con_renta_devengada');
    expect(antes.cuerpo.estado).toBe('vigente');
    await fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
  });

  it('si se anula primero el devengo, la cosecha sí se anula', async () => {
    await fijar(PORCENTAJE, 'a_la_cosecha');
    const { cicloId, contratoId } = await porcentaje();
    const cosecha = await cosechar(cicloId, '100');
    const devengo = await devengar(contratoId, cicloId, '20');
    await propietario().post(`${RUTA}/${devengo.cuerpo.id}/anular`, { motivo: 'Corrección' });

    const anulada = await propietario().post(`${COSECHAS}/${cosecha}/anular`, { motivo: 'Error de báscula' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await auditoriaDe(cosecha)).map((fila) => fila.accion)).toContain('anular');
    await fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
  });
});
