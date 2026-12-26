/** PL-EMB-1, paso 5b (§43.16 G, «5b, lista»): lo retenido por entregar, quién lo puede pagar y qué lo frena. */
import { beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { prepararRetencion, type Retencion } from './planilla-retenciones.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const RUTA = '/api/planilla/retenciones';
const entorno = usarEntornoApi();
let base: Retencion;
let cajero: ClienteApi;

beforeAll(async () => {
  base = await prepararRetencion(entorno, 'Lista de retenciones');
  cajero = await usuarioCon('Cajero', ['planilla.montos.ver', 'planilla.embargos.ver']);
});

const usuarioCon = (nombres: string, permisos: string[]) =>
  crearUsuarioConPermisos(entorno, base.cuenta, {
    nombres,
    apellidos: 'De retenciones',
    permisos: ['planilla.retenciones.ver', ...PERMISOS_DE_PAGOS, ...permisos],
  });

const listar = async (cliente: ClienteApi = cajero) => {
  const respuesta = await cliente.get(RUTA);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

const lineaDelEmbargo = async () => (await listar()).lineas[0];

const alimentos = (cambios: Record<string, unknown>) =>
  crearDescuento(
    base.cuenta.propietario,
    embargoDe(base.escenario, {
      clase: 'embargo_alimentos',
      cuota: '1500.00',
      expediente: '01234-2026-00050',
      fechaDeNotificacion: '2026-03-20',
      fechaDeInicio: '2026-03-20',
      ...cambios,
    }),
  );

describe('lo retenido por entregar', () => {
  it('sale de la línea retenida, con lo que puede pagar quien no tuvo que ver', async () => {
    const respuesta = await listar();

    expect(respuesta).toMatchObject({ totalPorPagar: '100.00', incompleto: false, sinExcepcion: false });
    expect(respuesta.lineas).toHaveLength(1);
    expect(respuesta.lineas[0]).toMatchObject({
      lineaId: base.linea.id,
      retenido: '100.00',
      porPagar: '100.00',
      enDisputa: '0.00',
      sinDisputa: { monto: '100.00', puedePagar: true, porQueNo: [] },
      liberada: { monto: '0.00', puedePagar: false },
      situacion: null,
      urgente: false,
      // Nadie ha cobrado todavía ese recibo: se dice antes de decidir si se entrega.
      avisos: [{ codigo: 'trabajador_sin_cobrar' }],
    });
    expect(respuesta.lineas[0].referencia).toMatch(/^EMB-/);
  });

  it('dice por qué no puede pagar quien registró la orden o aprobó la planilla', async () => {
    const delPropietario = (await listar(base.cuenta.propietario)).lineas[0].sinDisputa;
    const deQuienAprobo = await usuarioCon('Otro', ['planilla.montos.ver', 'planilla.embargos.ver']);

    expect(delPropietario).toMatchObject({ puedePagar: false, porQueNo: ['registro_la_orden', 'fijo_el_receptor'] });
    expect((await listar(deQuienAprobo)).lineas[0].sinDisputa.puedePagar).toBe(true);
  });

  it('sin ver embargos no sale y sin ver montos no lleva cifras', async () => {
    const sinEmbargos = await usuarioCon('Sin embargos', ['planilla.montos.ver']);
    const sinMontos = await usuarioCon('Sin montos', ['planilla.embargos.ver']);

    expect(await listar(sinEmbargos)).toMatchObject({ lineas: [], totalPorPagar: '0.00', incompleto: false });
    const respuesta = await listar(sinMontos);
    expect(respuesta.totalPorPagar).toBeNull();
    expect(respuesta.lineas[0]).toMatchObject({ retenido: null, porPagar: null, sinDisputa: { monto: null } });
  });

  it('fuera del alcance no sale nada', async () => {
    const lejano = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Lejano',
      apellidos: 'De retenciones',
      permisos: ['planilla.retenciones.ver', 'planilla.montos.ver', 'planilla.embargos.ver'],
    });

    expect(await listar(lejano)).toMatchObject({ lineas: [], totalPorPagar: '0.00' });
  });

  it('sin el permiso no entra', async () => {
    const ajeno = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Ajeno',
      apellidos: 'De retenciones',
      permisos: ['planilla.montos.ver'],
    });

    expect((await ajeno.get(RUTA)).estado).toBe(403);
  });

  it('con aprobaciones de Bancos encendidas dice que no hay excepción', async () => {
    const fijar = (valores: Record<string, unknown>) => fijarAprobaciones(entorno, base.cuenta.empresaId, valores);
    await fijar({ notas_de_debito: true, niveles: NIVELES_DE_PRUEBA });

    expect(await listar()).toMatchObject({ sinExcepcion: true });
    await fijar(SIN_APROBACIONES);
  });
});

describe('alimentos que llegan después', () => {
  it('«No los ordena» y rigen después: se entrega con el aviso', async () => {
    await alimentos({ traeAtrasos: 'no_los_ordena' });

    const linea = await lineaDelEmbargo();

    expect(linea).toMatchObject({ enDisputa: '0.00', sinDisputa: { monto: '100.00' } });
    expect(linea.avisos.map(({ codigo }: { codigo: string }) => codigo)).toEqual([
      'alimentos_posteriores',
      'trabajador_sin_cobrar',
    ]);
  });

  it('con «siempre» frena lo que el común perdería', async () => {
    const clave = 'planilla.embargos.freno_por_alimentos_posteriores';
    const fijar = (valor: string) => fijarVariableDePlanilla(entorno, base.cuenta.empresaId, { clave, valor });
    await fijar('siempre');

    const linea = await lineaDelEmbargo();

    expect(linea.avisos.map(({ codigo }: { codigo: string }) => codigo)).toEqual([
      'trabajador_sin_cobrar',
      'falta_informar_al_juzgado',
    ]);
    expect(Number(linea.frenado)).toBeGreaterThan(0);
    expect(linea.frenos).toEqual(['alimentos_lo_alcanzan']);
    await fijar('segun_la_orden');
  });
});

describe('lo urgente', () => {
  it('lo retenido tras el cese queda entero en disputa desde que se registra el levantamiento', async () => {
    await registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
      tipo: 'levantamiento',
      destinoDeLoRetenido: 'entregar_al_acreedor',
      firmeza: 'consta',
      recibidaEl: '2026-03-04',
      fecha: '2026-03-03',
      dejaDeRetenerDesde: '2026-03-04',
    });

    expect(await lineaDelEmbargo()).toMatchObject({
      situacion: 'tras_el_cese',
      urgente: true,
      enDisputa: '100.00',
      sinDisputa: { monto: '0.00', puedePagar: false },
    });
  });

  it('una orden pedida como error de registro también, desde el primer día', async () => {
    await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/terminar`, {
      motivo: 'Se registró dos veces',
      porErrorDeRegistro: true,
    });

    expect(await lineaDelEmbargo()).toMatchObject({ situacion: 'orden_por_error', urgente: true });
  });
});
