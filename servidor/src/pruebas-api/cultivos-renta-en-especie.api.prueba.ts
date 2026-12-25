/**
 * Renta en especie (CU-5d, CU-P14 = a): un contrato de Parcelas pagado en quintales de maíz entra al costo del ciclo
 * valuado a mercado y devengado por mes; el aviso de R-11 sale mientras falta, la anulación deja la fila contraria y la
 * auditoría, y las reglas del contrato y del destino se cumplen.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  nuevoCicloDe,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearTerceroDePrueba, RUTA_DE_CONTRATOS } from './soporte/escenario-de-contratos.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
// Sus datos tienen fechas de 2026.
relojDeLaAplicacionEn();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let referenciasDeArticulos: Awaited<ReturnType<typeof crearReferencias>>;
let contraparteId = '';

const propietario = () => propietarioDe(e);
const costosDe = async (cicloId: string) => (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;

const cicloConContrato = (cambios: Record<string, unknown> = {}) => cicloConContratoDe(e, contraparteId, cambios);
const cuerpoDeRenta = (contratoId: string, destino: Record<string, unknown>, cambios: Record<string, unknown> = {}) =>
  cuerpoDeRentaDe(e, { contratoId, articuloId, ...destino }, cambios);

const devengar = (contratoId: string, cicloId: string, cambios: Record<string, unknown> = {}) =>
  propietario().post(`${RUTA}/renta-en-especie`, cuerpoDeRenta(contratoId, { cicloId }, cambios));

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentaespecie');
  referenciasDeArticulos = await crearReferencias(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referenciasDeArticulos, {
    tipoDeInventario: 'producto_terminado',
  });
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Tierra, S. A.');
});

describe('devengar la renta en especie de un mes', () => {
  it('entra al costo del ciclo a valor de mercado y quita el aviso de R-11', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const antes = await costosDe(cicloId);

    const creada = await devengar(contratoId, cicloId);

    expect(antes.avisos).toEqual([expect.objectContaining({ codigo: 'renta_en_especie_sin_devengar' })]);
    expect(antes.avisos[0].mensaje).toContain('El costo de este ciclo no incluye la renta en especie');
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({
      origen: 'renta_en_especie',
      monto: '2505.00',
      mes: '2026-05-01',
      fecha: '2026-05-31',
      cantidad: '10.0000',
      valorUnitario: '250.500000',
      contratoId,
      articuloId,
      cicloId,
      estado: 'vigente',
    });
    const despues = await costosDe(cicloId);
    expect(despues.costoReal).toBe('2505.00');
    expect(despues.filas).toEqual([expect.objectContaining({ origen: 'renta_en_especie', monto: '2505.00' })]);
    expect(despues.avisos).toEqual([]);
    expect((await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.estado).toBe('en_curso');
  });

  it('el mismo mes no se devenga dos veces (aunque sea a la vez), pero otro mes sí', async () => {
    const { cicloId, contratoId } = await cicloConContrato();

    const respuestas = await Promise.all([devengar(contratoId, cicloId), devengar(contratoId, cicloId)]);
    const otroMes = await devengar(contratoId, cicloId, { mes: '2026-06-15' });

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect(respuestas.find((r) => r.estado === 422)?.cuerpo.error).toMatchObject({ codigo: 'renta_ya_devengada' });
    expect(otroMes.cuerpo).toMatchObject({ mes: '2026-06-01', fecha: '2026-06-30' });
    expect((await costosDe(cicloId)).costoReal).toBe('5010.00');
  });

  it('a la bolsa común de la localidad no toca ningún ciclo', async () => {
    const { contratoId } = await cicloConContrato();

    const creada = await propietario().post(
      `${RUTA}/renta-en-especie`,
      cuerpoDeRenta(contratoId, { cicloId: null, localidadId: e.siembras.localidadId }),
    );

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({ cicloId: null, origen: 'renta_en_especie' });
    const bolsa = await propietario().get(`${RUTA}?soloBolsa=true`);
    expect(bolsa.cuerpo.map((a: { id: string }) => a.id)).toContain(creada.cuerpo.id);
  });
});

describe('lo que no se devenga', () => {
  it('un contrato en dinero, o un ciclo de otras parcelas, no sirven', async () => {
    const enDinero = await cicloConContrato({ formaDeRenta: 'dinero', montoPorPeriodo: '1500', moneda: 'GTQ' });
    const { contratoId } = await cicloConContrato();
    const otroCiclo = await nuevoCicloDe(e);

    const sinEspecie = await devengar(enDinero.contratoId, enDinero.cicloId);
    const deOtraParcela = await devengar(contratoId, otroCiclo);

    expect(sinEspecie.estado).toBe(422);
    expect(sinEspecie.cuerpo.error).toMatchObject({ codigo: 'contrato_sin_renta_en_especie' });
    expect(deOtraParcela.estado).toBe(422);
    expect(deOtraParcela.cuerpo.error).toMatchObject({ codigo: 'renta_fuera_del_contrato' });
  });

  it('un mes fuera del contrato, un artículo o contrato inexistente y cifras mal escritas se rechazan', async () => {
    const { cicloId, contratoId } = await cicloConContrato();

    const fueraDeVigencia = await devengar(contratoId, cicloId, { mes: '2025-12-01' });
    const sinArticulo = await devengar(contratoId, cicloId, { articuloId: crypto.randomUUID() });
    const sinContrato = await devengar(crypto.randomUUID(), cicloId);
    const decimales = await devengar(contratoId, cicloId, { cantidad: '1.00001' });
    const centavo = await devengar(contratoId, cicloId, { valorUnitario: '0.000001' });

    expect(fueraDeVigencia.cuerpo.error).toMatchObject({ codigo: 'contrato_sin_renta_en_especie' });
    expect(sinArticulo.estado).toBe(404);
    expect(sinContrato.estado).toBe(404);
    expect(decimales.estado).toBe(400);
    expect(centavo.estado).toBe(400);
  });

  it('la base no acepta una renta sin contrato ni una compra con datos de renta', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const creada = await devengar(contratoId, cicloId);

    const sinContrato = () =>
      comoPropietario('update cultivos.asignaciones set contrato_id = null where id = $1', [creada.cuerpo.id]);
    const conLlaveDeCompra = () =>
      comoPropietario('update cultivos.asignaciones set movimiento_bancario_id = gen_random_uuid() where id = $1', [
        creada.cuerpo.id,
      ]);

    await expect(sinContrato()).rejects.toThrow(/asignaciones_datos_de_renta/);
    await expect(conLlaveDeCompra()).rejects.toThrow();
  });
});

describe('anular la renta', () => {
  it('deja la fila contraria, vuelve el aviso, audita y permite devengar el mes de nuevo', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const creada = await devengar(contratoId, cicloId);

    const anulada = await propietario().post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Valor mal calculado' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Valor mal calculado' });
    const costos = await costosDe(cicloId);
    expect(costos.costoReal).toBe('0.00');
    expect(costos.filas.map((f: { monto: string; esReversa: boolean }) => [f.monto, f.esReversa])).toEqual([
      ['2505.00', false],
      ['-2505.00', true],
    ]);
    expect(costos.avisos).toHaveLength(1);
    expect((await auditoriaDe(creada.cuerpo.id)).map((a) => a.accion)).toContain('anular');
    const otraVez = await devengar(contratoId, cicloId, { valorUnitario: '260' });
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
  });
});

describe('un contrato terminado y los topes de la renta', () => {
  it('terminado antes de tiempo, ya no devenga los meses posteriores a su terminación', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const terminado = await propietario().post(`${RUTA_DE_CONTRATOS}/${contratoId}/terminar`, {
      fecha: '2026-06-30',
      motivo: 'Fin anticipado',
    });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);

    const antes = await devengar(contratoId, cicloId, { mes: '2026-06-01' });
    const despues = await devengar(contratoId, cicloId, { mes: '2026-08-01' });

    expect(antes.estado, JSON.stringify(antes.cuerpo)).toBe(201);
    expect(despues.estado).toBe(422);
    expect(despues.cuerpo.error).toMatchObject({ codigo: 'contrato_sin_renta_en_especie' });
  });

  it('un mes que todavía no empieza no se devenga', async () => {
    const { cicloId, contratoId } = await cicloConContrato({ fechaDeFin: null });

    const futuro = await devengar(contratoId, cicloId, { mes: '2999-01-01' });

    expect(futuro.estado).toBe(400);
  });

  it('el mes de un contrato en cantidad no pasa de lo pactado y no mezcla ciclo y bolsa si el ciclo ocupa todas sus parcelas', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const aLaBolsa = (cantidad: string) =>
      propietario().post(
        `${RUTA}/renta-en-especie`,
        cuerpoDeRenta(contratoId, { cicloId: null, localidadId: e.siembras.localidadId }, { cantidad }),
      );

    const primera = await devengar(contratoId, cicloId, { cantidad: '6' });
    const demasiado = await aLaBolsa('6');
    const resto = await aLaBolsa('4');

    expect(primera.estado).toBe(201);
    expect(demasiado.estado).toBe(422);
    expect(demasiado.cuerpo.error).toMatchObject({ codigo: 'renta_excede_lo_pactado' });
    expect(resto.estado).toBe(422);
    expect(resto.cuerpo.error).toMatchObject({ codigo: 'renta_mezcla_ciclo_y_bolsa' });
  });

  it('con periodicidad por cosecha va solo a un ciclo y la temporada no pasa de lo pactado', async () => {
    const { cicloId, contratoId } = await cicloConContrato({ periodicidad: 'por_cosecha', cantidadPorPeriodo: '20' });

    const primera = await devengar(contratoId, cicloId, { cantidad: '20' });
    const segunda = await devengar(contratoId, cicloId, { cantidad: '1', mes: '2026-09-01' });
    const aLaBolsa = await propietario().post(
      `${RUTA}/renta-en-especie`,
      cuerpoDeRenta(contratoId, { cicloId: null, localidadId: e.siembras.localidadId }),
    );

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(segunda.estado).toBe(422);
    expect(segunda.cuerpo.error).toMatchObject({ codigo: 'renta_excede_lo_pactado' });
    expect(aLaBolsa.estado).toBe(422);
    expect(aLaBolsa.cuerpo.error).toMatchObject({ codigo: 'renta_requiere_ciclo' });
  });

  it('el porcentaje de la cosecha se devenga una vez por ciclo', async () => {
    const { cicloId, contratoId } = await cicloConContrato({
      formaDeRenta: 'especie_porcentaje',
      periodicidad: 'por_cosecha',
      cantidadPorPeriodo: null,
      porcentajeDeCosecha: '20',
    });

    const sinCosecha = await costosDe(cicloId);
    const primera = await devengar(contratoId, cicloId, { cantidad: '8' });
    const otraVez = await devengar(contratoId, cicloId, { cantidad: '2', mes: '2026-06-01' });

    expect(sinCosecha.avisos).toEqual([]);
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(otraVez.estado).toBe(422);
    expect(otraVez.cuerpo.error).toMatchObject({ codigo: 'porcentaje_ya_devengado_en_el_ciclo' });
  });

  it('un artículo distinto al de las rentas del contrato hay que confirmarlo', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const otroArticulo = await crearArticuloDe(e.siembras.cuenta, referenciasDeArticulos, {
      tipoDeInventario: 'producto_terminado',
      nombre: 'Frijol negro',
      codigo: 'FRIJOL-1',
    });
    await devengar(contratoId, cicloId);

    const sinConfirmar = await devengar(contratoId, cicloId, { articuloId: otroArticulo, mes: '2026-06-01' });
    const confirmada = await devengar(contratoId, cicloId, {
      articuloId: otroArticulo,
      mes: '2026-06-01',
      confirmarArticuloDistinto: true,
    });

    expect(sinConfirmar.estado).toBe(422);
    expect(sinConfirmar.cuerpo.error).toMatchObject({ codigo: 'articulo_de_renta_por_confirmar' });
    expect(confirmada.estado, JSON.stringify(confirmada.cuerpo)).toBe(201);
    expect(confirmada.cuerpo.avisos).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: 'articulo_de_renta_distinto' })]),
    );
  });

  it('un contrato con prórroga automática sigue devengando después de su fecha de fin', async () => {
    const { cicloId, contratoId } = await cicloConContrato({ fechaDeFin: '2026-05-31', prorrogaAutomatica: true });

    const despues = await devengar(contratoId, cicloId, { mes: '2026-06-01' });

    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(201);
  });

  it('un mes antes del ciclo se bloquea porque contaría el costo fuera de su vida', async () => {
    const { cicloId, contratoId } = await cicloConContrato({ fechaDeInicio: '2025-01-01' });

    const antes = await devengar(contratoId, cicloId, { mes: '2025-06-01' });

    expect(antes.estado).toBe(422);
    expect(antes.cuerpo.error).toMatchObject({ codigo: 'renta_fuera_de_la_vida_del_ciclo' });
  });
});
