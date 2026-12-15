/**
 * MM-B5: lo que Bancos le responde a Multimoneda (diseño §9.2): sus cuentas en moneda extranjera como fondos, las
 * transferencias entre monedas como realizados puntuales y los movimientos con tipo de referencia por revisar.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/multimoneda.contratos.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: BancosEnDolares;

beforeAll(async () => {
  e = await BancosEnDolares.preparar(entorno, 'bmmq');
});

afterAll(() => e?.limpiar());

/** El día de hoy movido `dias` días. */
function diaMovido(dias: number): string {
  const dia = new Date(`${HOY}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

const preguntarPartidas = (rango: { desde: string; hasta: string }, operador: Operador = e.operador) =>
  dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, async () =>
    mediador.preguntarATodos(operador, 'multimoneda.partidas_en_moneda_extranjera', rango),
  );

const partidasDe = async (rango: { desde: string; hasta: string }, operador?: Operador) =>
  (await preguntarPartidas(rango, operador)).flatMap(({ respuesta }) => respuesta.partidas);

describe('preguntas de Bancos a Multimoneda', () => {
  it('una cuenta en dólares es un fondo con su saldo y los equivalentes de lo que se movió', async () => {
    const cuenta = await e.cuentaEn('USD');
    expect((await e.nota(cuenta.id)).estado).toBe(201);
    expect((await e.nota(cuenta.id, { tipo: 'debito', monto: '100.00' })).estado).toBe(201);

    const partidas = await partidasDe({ desde: HOY, hasta: HOY });
    const fondo = partidas.find(({ registroId }) => registroId === cuenta.id);

    expect(fondo).toMatchObject({
      modulo: 'bancos',
      recurso: 'bancos.cuentas-bancarias',
      moneda: 'USD',
      monetaria: true,
      naturaleza: 'cuenta_bancaria',
      sentido: 'activo',
      forma: 'fondo',
      fechaDeOrigen: HOY,
      saldoAlInicioCentavos: 0,
      saldoAlFinalCentavos: 90_000,
      movimientosEnQuetzalesCentavos: 675_000,
      valorOriginalEnQuetzalesCentavos: 675_000,
    });
  });

  it('en un rango posterior el saldo pasa a ser el de inicio y no hay movimientos; antes de abrirla no sale', async () => {
    const cuenta = await e.cuentaConDolares();

    const despues = await partidasDe({ desde: diaMovido(1), hasta: diaMovido(2) });
    expect(despues.find(({ registroId }) => registroId === cuenta.id)).toMatchObject({
      saldoAlInicioCentavos: 100_000,
      saldoAlFinalCentavos: 100_000,
      movimientosEnQuetzalesCentavos: 0,
    });

    const antes = await partidasDe({ desde: diaMovido(-30), hasta: diaMovido(-1) });
    expect(antes.find(({ registroId }) => registroId === cuenta.id)).toBeUndefined();
  });

  it('las cuentas en quetzales no se informan', async () => {
    const quetzales = await e.cuentaEn('GTQ');
    expect((await e.nota(quetzales.id)).estado).toBe(201);

    const partidas = await partidasDe({ desde: HOY, hasta: HOY });

    expect(partidas.find(({ registroId }) => registroId === quetzales.id)).toBeUndefined();
  });

  it('una transferencia entre monedas es un realizado puntual con su diferencial; anulada, desaparece', async () => {
    const dolares = await e.cuentaConDolares();
    const quetzales = await e.cuentaEn('GTQ');
    const registrada = await e.propietario.post('/api/bancos/transferencias', {
      cuentaOrigenId: dolares.id,
      cuentaDestinoId: quetzales.id,
      fecha: HOY,
      monto: '100.00',
      montoDestino: '760.00',
      referencia: null,
      observaciones: null,
    });
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);

    const conversion = (await partidasDe({ desde: HOY, hasta: HOY })).find(
      ({ registroId }) => registroId === registrada.cuerpo.id,
    );
    expect(conversion).toMatchObject({
      recurso: 'bancos.transferencias',
      moneda: 'USD',
      naturaleza: 'conversion',
      forma: 'realizado',
      montoOriginalCentavos: 10_000,
      valorOriginalEnQuetzalesCentavos: 75_000,
      diferencialCentavos: 1_000,
    });

    await e.propietario.post(`/api/bancos/transferencias/${registrada.cuerpo.id}/anular`, { motivo: 'Error' });
    const despues = await partidasDe({ desde: HOY, hasta: HOY });
    expect(despues.find(({ registroId }) => registroId === registrada.cuerpo.id)).toBeUndefined();
  });

  it('una transferencia anulada en otro mes deja su realizado en el mes de la transferencia y el contrario en el de la anulación', async () => {
    await e.tipoDelDolarEn(diaMovido(-70));
    await e.tipoDelDolarEn(diaMovido(-60));
    const dolares = await e.cuentaEn('USD');
    expect((await e.nota(dolares.id, { fecha: diaMovido(-70) })).estado).toBe(201);
    const quetzales = await e.cuentaEn('GTQ');
    const registrada = await e.propietario.post('/api/bancos/transferencias', {
      cuentaOrigenId: dolares.id,
      cuentaDestinoId: quetzales.id,
      fecha: diaMovido(-60),
      monto: '100.00',
      montoDestino: '760.00',
      referencia: null,
      observaciones: null,
    });
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    const anulada = await e.propietario.post(`/api/bancos/transferencias/${registrada.cuerpo.id}/anular`, {
      motivo: 'Error',
      fecha: HOY,
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    const enSuMes = await partidasDe({ desde: diaMovido(-60), hasta: diaMovido(-60) });
    const enLaAnulacion = await partidasDe({ desde: HOY, hasta: HOY });
    const propia = ({ registroId }: { registroId: string }) => registroId === registrada.cuerpo.id;
    expect(enSuMes.find(propia)).toMatchObject({ diferencialCentavos: 1_000, fechaDeOrigen: diaMovido(-60) });
    expect(enLaAnulacion.find(propia)).toMatchObject({ diferencialCentavos: -1_000, fechaDeOrigen: HOY });
  });

  it('los movimientos con tipo de referencia salen para revisar; los de quetzales no', async () => {
    const cuenta = await e.cuentaEn('USD');
    const nota = await e.nota(cuenta.id, { referencia: 'DEP-1' });
    const quetzales = await e.cuentaEn('GTQ');
    await e.nota(quetzales.id);

    const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(e.operador, () =>
      mediador.preguntarATodos(e.operador, 'multimoneda.operaciones_con_tipo_por_revisar', {
        desde: HOY,
        hasta: HOY,
      }),
    );
    const operaciones = respuestas.flatMap(({ respuesta }) => respuesta.operaciones);

    expect(operaciones.find(({ registroId }) => registroId === nota.cuerpo.id)).toMatchObject({
      modulo: 'bancos',
      recurso: 'bancos.movimientos',
      descripcion: 'Nota de crédito DEP-1',
      moneda: 'USD',
      fecha: HOY,
      fechaDelTipoDeCambio: HOY,
      tipoDeCambio: '7.50000000',
      montoEnMonedaCentavos: 100_000,
      montoEnQuetzalesCentavos: 750_000,
    });
    expect(operaciones.every(({ moneda }) => moneda !== 'GTQ')).toBe(true);
  });

  it('una empresa no ve lo de otra', async () => {
    const operadorAjeno = { ...e.operador, cuentaId: e.sin.cuentaId, empresaId: e.sin.empresaId };

    expect(await partidasDe({ desde: HOY, hasta: HOY }, operadorAjeno)).toEqual([]);
  });
});

describe('por las rutas reales de Multimoneda (sin unidad de trabajo de quien pregunta)', () => {
  it('el diferencial y la lista por revisar responden 200 con Bancos activo', async () => {
    const cuenta = await e.cuentaEn('USD');
    expect((await e.nota(cuenta.id)).estado).toBe(201);

    const finDeMes = new Date(Date.UTC(Number(HOY.slice(0, 4)), Number(HOY.slice(5, 7)) - 1, 0))
      .toISOString()
      .slice(0, 10);
    const iniciales = new Date(`${finDeMes.slice(0, 7)}-01T00:00:00Z`);
    iniciales.setUTCDate(0);
    // El diferencial pide el tipo del cierre del mes y el del cierre del anterior.
    for (const fecha of [iniciales.toISOString().slice(0, 10), finDeMes]) {
      const cierre = await entorno.soporte.post('/api/tipos-de-cambio', {
        moneda: 'USD',
        fecha,
        referencia: '7.5',
        motivo: 'Cierre de la prueba de rutas',
      });
      expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(201);
    }

    const diferencial = await e.propietario.get(`/api/multimoneda/diferencial?mes=${finDeMes.slice(0, 7)}`);
    const porRevisar = await e.propietario.get(
      `/api/multimoneda/diferencial/por-revisar?desde=${finDeMes.slice(0, 7)}-01&hasta=${finDeMes}`,
    );

    expect(diferencial.estado, JSON.stringify(diferencial.cuerpo)).toBe(200);
    expect(porRevisar.estado, JSON.stringify(porRevisar.cuerpo)).toBe(200);
  });
});
