/**
 * FEL-C18A: la conciliación no calla una sustituta de otro mes: ni cuando sus montos no son los del libro ni cuando la
 * venta se anuló en el libro y la SAT la sigue mostrando vigente.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { venderYCertificar, type VentaCertificadaEnLaSat } from './ventas-con-aceptacion.soporte.js';
import { prepararConCertificador, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { MES_ANTERIOR, rechazadaDelMesPasado } from './ventas-rechazada-de-otro-mes.soporte.js';
import { cuadreDelMes, filaDe, importar, nitDelEmisor, sustitutaPorFuera } from './ventas-sustituta-y-sat.soporte.js';
import { crearPersona, darCaja } from './ventas-vcj8.soporte.js';
import { autorizarVenta, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;
let nit: string;
let aprobador: Awaited<ReturnType<typeof crearPersona>>;

beforeAll(async () => {
  await vaciarSolicitudes();
  e = await prepararConCertificador(entorno, 'sustitutaconciliada');
  motor = new MotorDePrueba();
  nit = await nitDelEmisor(e);
  aprobador = await crearPersona(entorno, e, {
    nombres: 'Anula',
    permisos: ['ventas.anular', 'ventas.anular-turno-cerrado', 'cajas.ver'],
  });
  await darCaja(entorno, e, { usuarioId: aprobador.id, cajaIds: [e.cajaId] });
});

/** Una rechazada del mes pasado con su sustituta registrada por fuera y ya importada de la SAT. */
async function sustituidaPorFueraEImportada(numero: string, montos: Record<string, string> = {}) {
  const venta = await rechazadaDelMesPasado(e, motor);
  const autorizacion = randomUUID();
  const respuesta = await sustitutaPorFuera(e, venta, { autorizacion, numero });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  await importar(e, filaDe(nit, { autorizacion, serie: 'PORTAL', numero }, montos));
  return { venta, autorizacion };
}

async function anular(venta: VentaCertificadaEnLaSat, causa: 'error_de_captura' | 'fel_anulada_en_la_sat') {
  const autorizacionId = await autorizarVenta(
    { ...e, usuarioDelEncargado: aprobador.usuario },
    { accion: 'anular_venta', referencia: venta.ventaId, causa, montoEnCentavos: 112_000, solicita: e.dueno },
  );
  const respuesta = await e.dueno.post(`${VENTAS}/${venta.ventaId}/anular`, {
    ...{ causa, motivo: 'Era de otra venta', autorizacionId, mercaderia: { volvio: true } },
    ...(causa === 'fel_anulada_en_la_sat' && { fechaDeAnulacionSat: HOY }),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const conNumero = (numero: string) => expect.objectContaining({ serie: 'PORTAL', numero });

describe('la sustituta de otro mes en la conciliación', () => {
  it('con otro total en la SAT sale en «montos distintos» y no cuadra', async () => {
    await sustituidaPorFueraEImportada('701', {
      ...{ 'Gran Total (Moneda Original)': '11200', 'IVA (monto de este impuesto)': '1200' },
    });

    const cuadre = await cuadreDelMes(e);

    expect(cuadre.montosDistintos.filas, JSON.stringify(cuadre)).toContainEqual(
      expect.objectContaining({ numero: '701', total: '11200.00', totalDelLibro: '1120.00', ivaDelLibro: '120.00' }),
    );
    expect(cuadre.sinRegistrar.filas).not.toContainEqual(conNumero('701'));
    expect(cuadre.cuadra).toBe(false);
  });

  it.each([
    { causa: 'error_de_captura' as const, numero: '702', razon: 'por_registrar' },
    { causa: 'fel_anulada_en_la_sat' as const, numero: '703', razon: 'anulado_en_el_libro' },
  ])('anulada la venta ($causa), la que sigue vigente en la SAT queda sin registrar', async (caso) => {
    const { venta } = await sustituidaPorFueraEImportada(caso.numero);
    expect((await cuadreDelMes(e)).sinRegistrar.filas).not.toContainEqual(conNumero(caso.numero));

    await anular(venta, caso.causa);

    const cuadre = await cuadreDelMes(e);
    expect(cuadre.sinRegistrar.filas, JSON.stringify(cuadre)).toContainEqual(
      expect.objectContaining({ numero: caso.numero, razon: caso.razon }),
    );
    expect(cuadre.cuadra).toBe(false);
  });

  it('anulada la venta, la original que la SAT aún da por vigente también sale sin registrar', async () => {
    const { venta } = await sustituidaPorFueraEImportada('705');
    const original = { autorizacion: venta.autorizacion, serie: venta.serie, numero: venta.numero };
    await importar(e, filaDe(nit, original));
    const conElNumero = expect.objectContaining({ numero: venta.numero.toUpperCase() });
    expect((await cuadreDelMes(e)).sinRegistrar.filas).not.toContainEqual(conElNumero);

    await anular(venta, 'error_de_captura');

    const cuadre = await cuadreDelMes(e);
    expect(cuadre.sinRegistrar.filas, JSON.stringify(cuadre)).toContainEqual(conElNumero);
  });

  it('certificada tarde con otros montos en la SAT, la nota dice los de la SAT', async () => {
    const venta = await venderYCertificar(e, motor);
    await comoPropietario(
      `set session_replication_role = replica;
       update libro_de_ventas.documentos set periodo = '${MES_ANTERIOR}' where autorizacion_fel = '${venta.autorizacion}';`,
      [],
    );
    const montos = { 'Gran Total (Moneda Original)': '11200', 'IVA (monto de este impuesto)': '1200' };
    await importar(e, filaDe(nit, venta, montos));

    const cuadre = await cuadreDelMes(e);

    expect(cuadre.montosDistintos.filas, JSON.stringify(cuadre)).toContainEqual(
      expect.objectContaining({ total: '11200.00', totalDelLibro: '1120.00' }),
    );
    expect(cuadre.deOtroMes.join(' ')).toContain('Sobra IVA Q1200.00 en la SAT');
    expect(cuadre.deOtroMes.join(' ')).toContain('en el libro Q120.00');
    expect(cuadre.cuadra).toBe(false);
  });

  it('anulada por error de captura, se anota en la venta correcta', async () => {
    const { venta, autorizacion } = await sustituidaPorFueraEImportada('704');
    await anular(venta, 'error_de_captura');
    const correcta = await rechazadaDelMesPasado(e, motor);

    const respuesta = await sustitutaPorFuera(e, correcta, { autorizacion, numero: '704' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });
});
