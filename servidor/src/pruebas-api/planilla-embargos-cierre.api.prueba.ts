/**
 * PL-EMB-1, cierre (`docs/modulos/diseno-planilla.md` §43.14): lo que la planilla avisa de un levantamiento, lo que la API
 * dice de cada orden y los mensajes de lo que no se puede.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento, levantamiento, pedirDevolucion } from './soporte/devolucion-de-embargo.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  BAJO_MINIMO,
  autorizarDevolver,
  calcular,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();

const codigos = (cuerpo: unknown) =>
  (cuerpo as { advertencias: { codigo: string }[] }).advertencias.map((a) => a.codigo);
const detalles = (cuerpo: unknown) => JSON.stringify((cuerpo as { advertencias: unknown }).advertencias);
const mensajeDe = (respuesta: { cuerpo: unknown }) =>
  (respuesta.cuerpo as { error: { mensaje: string } }).error.mensaje;
const resolucionesDe = (base: EmbargoRetenido) =>
  base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`);

describe('un levantamiento que ya rige con la orden vigente', () => {
  let base: EmbargoRetenido;
  let planillaId: string;

  beforeAll(async () => {
    base = await prepararEmbargoRetenido(entorno, 'Levantada vigente');
  });

  it('al registrarlo dice cómo terminar la orden en el mismo paso', async () => {
    const ruta = `${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`;
    const respuesta = await base.cuenta.propietario.post(ruta, levantamiento());

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.terminacion).toBe('por_autorizar');
    expect((await resolucionesDe(base)).cuerpo.terminacion).toBe('por_autorizar');
  });

  it('se avisa al calcular y antes de aprobar, sin nombrarlo a quien no ve embargos', async () => {
    planillaId = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 1 });
    const calculada = await calcular(base, planillaId);
    const vista = await base.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}`);
    const ajena = await base.aprobador.get(`${RUTA_DE_PLANILLAS}/${planillaId}`);

    expect(codigos(calculada.cuerpo)).toEqual(['orden_levantada_vigente']);
    expect(codigos(vista.cuerpo)).toEqual(['orden_levantada_vigente']);
    expect(codigos(ajena.cuerpo)).toEqual(['descuentos_por_revisar']);
    expect(detalles(ajena.cuerpo)).not.toMatch(/embargo/i);
  });

  it('el recibo lleva el nombre que imprime, aunque falte ver los conceptos o los embargos', async () => {
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/recibos`;
    const ajeno = await base.aprobador.get(ruta);
    const propio = await base.cuenta.propietario.get(ruta);
    const nombres = (cuerpo: unknown) =>
      (cuerpo as { lineas: { nombreDelConcepto: string }[] }[])[0]!.lineas.map((linea) => linea.nombreDelConcepto);

    expect(nombres(ajeno.cuerpo)).toContain('Embargo judicial');
    expect(nombres(propio.cuerpo).every((nombre) => nombre.length > 0 && !nombre.includes('_'))).toBe(true);
  });

  it('al aprobar se sigue avisando con el texto neutro', async () => {
    const aprobada = await base.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(codigos(aprobada.cuerpo)).toContain('descuentos_por_revisar');
  });
});

describe('lo pedido, la fecha y la planilla anulada', () => {
  let base: EmbargoRetenido;

  beforeAll(async () => {
    base = await prepararEmbargoRetenido(entorno, 'Lo pendiente');
  });

  it('la orden dice qué espera a otra persona y cuánto queda por pedir', async () => {
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId);
    await pedirDevolucion(base.cuenta.propietario, base.embargoId, { resolucionId, monto: '40.00' });
    const resumen = (await resolucionesDe(base)).cuerpo;
    const lista = await base.cuenta.propietario.get(RUTA_DE_DESCUENTOS);
    const orden = (lista.cuerpo as { id: string; solicitudesPendientes?: { tipo: string; monto: string }[] }[]).find(
      ({ id }) => id === base.embargoId,
    );

    expect(resumen.porSolicitar).toBe('0.00');
    expect(resumen.pendientes).toMatchObject([{ tipo: 'devolver', monto: '40.00' }]);
    expect(orden!.solicitudesPendientes).toMatchObject([{ tipo: 'devolver', monto: '40.00' }]);
  });

  it('una fecha anterior a la autorización se rechaza diciendo desde cuándo', async () => {
    const [pendiente] = (await resolucionesDe(base)).cuerpo.pendientes as { id: string }[];
    await base.autorizador.post(`/api/planilla/autorizaciones-de-embargos/${pendiente!.id}/resolver`, {
      decision: 'autorizar',
    });
    const rechazado = await reintegrarEmbargo(base, { fecha: '2026-03-31' });

    expect(codigoDe(rechazado)).toBe('devolucion_con_fecha_anterior');
    expect(mensajeDe(rechazado)).toMatch(/del \d{2}\/\d{2}\/\d{4} en adelante/);
  });

  it('terminar con toda la devolución por salir todavía pide otra persona', async () => {
    await autorizarDevolver(base, '60.00');
    for (const monto of ['40.00', '60.00']) {
      const registrado = await reintegrarEmbargo(base, { monto, forma: 'por_banco' });
      expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    }

    expect((await resolucionesDe(base)).cuerpo.terminacion).toBe('por_autorizar');
  });

  it('un embargo no cambia de clase ni por fuera del caso de uso', async () => {
    const [orden] = await comoPropietario<{ creado_por: string }>(
      'select creado_por from planilla.descuentos_programados where id = $1',
      [base.embargoId],
    );
    const escribir = comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, (sql) =>
      sql(`update planilla.descuentos_programados set clase = 'embargo_alimentos' where id = $1`, [base.embargoId]),
    );

    await expect(escribir).rejects.toThrow(/autoria_de_embargo_fija/);
  });
});
