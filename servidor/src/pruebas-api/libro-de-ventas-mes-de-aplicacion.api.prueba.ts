/**
 * LV-9 por la API: el mes en que se resta la retención de IVA según la opción de cada empresa, el mes declarado, la
 * variable auditada y el aviso de las constancias que faltan al declarar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, consultar } from './soporte/escenario-de-documentos.js';
import { declarar, detalleDe, mesDe, reabrir, RUTA_PERIODOS } from './soporte/escenario-de-periodos.js';
import { RUTA_CONSTANCIAS, RUTA_RETENCIONES } from './soporte/escenario-de-retenciones-de-venta.js';
import {
  documentoDeVentaDePrueba,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import {
  anotarConstancia,
  conOtroCliente,
  dia,
  escenarioConAgente,
  facturaDe,
  MES_1,
  MES_2,
  periodoGuardado,
  ponerMesDelSectorPublico,
  ponerMesDePrivados,
  registrarFactura,
  retenidoEnLaFoto,
} from './soporte/escenario-del-mes-de-la-retencion.js';

const entorno = usarEntornoApi();
let conFactura: EscenarioDeVentas;
let conConstancia: EscenarioDeVentas;

const DECLARACION = { remanenteDeCreditoAnterior: '4000.00', remanenteDeRetencionesAnterior: '0.00' };
const propietario = () => conFactura.cuenta.propietario;

beforeAll(async () => {
  conFactura = await escenarioConAgente(entorno, 'lvnuevefactura');
  conConstancia = await escenarioConAgente(entorno, 'lvnuevepapel');
  const cambio = await ponerMesDePrivados(entorno, conConstancia.cuenta.empresaId, {
    valor: 'constancia',
    motivo: 'Lo pidió la empresa',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
});

describe('el mes según la opción de cada empresa', () => {
  it('2: con la factura y la constancia en meses distintos, cada empresa propone el suyo', async () => {
    const porFactura = await facturaDe(conFactura, dia(mesDe(-4), 20));
    const porConstancia = await facturaDe(conConstancia, dia(mesDe(-4), 20));

    const una = await anotarConstancia(conFactura, porFactura, { fecha: dia(mesDe(-3), 12) });
    const otra = await anotarConstancia(conConstancia, porConstancia, { fecha: dia(mesDe(-3), 12) });

    expect([una.estado, otra.estado]).toEqual([201, 201]);
    expect(await periodoGuardado(porFactura)).toBe(mesDe(-4));
    expect(await periodoGuardado(porConstancia)).toBe(mesDe(-3));
  });

  it('11: cambiar la opción exige motivo, queda auditada como permanente y no mueve lo anotado', async () => {
    const empresa = conConstancia.cuenta.empresaId;
    const antes = await consultar<{ periodo_de_aplicacion: string }>(
      'select periodo_de_aplicacion::text from libro_de_ventas.retenciones_recibidas where empresa_id = $1',
      [empresa],
    );

    const sinMotivo = await ponerMesDePrivados(entorno, empresa, { valor: 'factura' });
    const conMotivo = await ponerMesDePrivados(entorno, empresa, { valor: 'constancia', motivo: 'Se confirma' });
    const auditoria = await consultar<{ motivo: string }>(
      "select motivo from core.auditoria where recurso = 'libro-de-ventas.configuracion' and accion = 'configurar' and empresa_id = $1 order by creado_en",
      [empresa],
    );
    const despues = await consultar<{ periodo_de_aplicacion: string }>(
      'select periodo_de_aplicacion::text from libro_de_ventas.retenciones_recibidas where empresa_id = $1',
      [empresa],
    );

    expect(sinMotivo.estado).toBeGreaterThanOrEqual(400);
    expect(conMotivo.estado).toBe(204);
    expect(auditoria.map((fila) => fila.motivo)).toEqual(['Lo pidió la empresa', 'Se confirma']);
    expect(despues).toEqual(antes);
  });

  it('11: la opción del sector público también se lee de la configuración de la empresa', async () => {
    const base = await escenarioConAgente(entorno, 'lvnueveestado');
    const estado = await conOtroCliente(base, 'Ministerio de prueba', { agenteDeRetencionIva: 'sector_publico' });
    const empresa = estado.cuenta.empresaId;
    const anotar = (id: string) => anotarConstancia(estado, id, { total: '3000.00' });
    const antes = await facturaDe(estado, dia(mesDe(-4), 20), '112000.00');
    expect((await anotar(antes)).estado).toBe(201);

    const sinMotivo = await ponerMesDelSectorPublico(entorno, empresa, { valor: 'factura' });
    const conMotivo = await ponerMesDelSectorPublico(entorno, empresa, { valor: 'factura', motivo: 'Del Estado' });
    const despues = await facturaDe(estado, dia(mesDe(-4), 21), '112000.00');
    expect((await anotar(despues)).estado).toBe(201);
    const auditoria = await consultar<{ motivo: string }>(
      "select motivo from core.auditoria where recurso = 'libro-de-ventas.configuracion' and accion = 'configurar' and empresa_id = $1",
      [empresa],
    );

    expect(sinMotivo.estado).toBeGreaterThanOrEqual(400);
    expect(conMotivo.estado).toBe(204);
    expect(auditoria.map((fila) => fila.motivo)).toEqual(['Del Estado']);
    expect(await periodoGuardado(antes)).toBe(MES_1);
    expect(await periodoGuardado(despues)).toBe(mesDe(-4));
  });

  it('28: la retención indebida del Estado, con constancia, se resta en el mes de la regla', async () => {
    const base = await escenarioConAgente(entorno, 'lvnueveindebida');
    await configurarEmpresa(base.cuenta, { agenteDeRetencionIva: 'otro' });
    const estado = await conOtroCliente(base, 'Ministerio agente', { agenteDeRetencionIva: 'sector_publico' });
    const documento = await registrarFactura(estado, dia(MES_2, 20), '112000.00');
    const informada = await estado.cuenta.propietario.post(RUTA_RETENCIONES, {
      documentoId: documento.id,
      regla: 'iva_sector_publico',
      base: '12000.00',
      monto: '3000.00',
    });
    const id = informada.cuerpo.resultado.id as string;

    const anotada = await anotarConstancia(estado, id, { total: '3000.00' });
    const delMesDeLaRegla = await declarar(estado.cuenta.propietario, MES_1, DECLARACION);
    const delMesDeLaFactura = await declarar(estado.cuenta.propietario, MES_2, DECLARACION);

    expect(documento.retenciones).toEqual([]);
    expect(informada.cuerpo.resultado.esIndebida).toBe(true);
    expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBe(201);
    expect(await periodoGuardado(id)).toBe(MES_1);
    expect(retenidoEnLaFoto(delMesDeLaRegla)).toBe('3000.00');
    expect(retenidoEnLaFoto(delMesDeLaFactura)).toBe('0.00');
  });

  it('12: un mes anterior al de la factura se rechaza al registrar y al cambiar el período', async () => {
    const id = await facturaDe(conFactura, dia(MES_2, 20));

    const alRegistrar = await anotarConstancia(conFactura, id, {
      periodoDeAplicacion: mesDe(-3),
      motivoDelPeriodo: 'x',
    });
    const alCambiar = await propietario().post(`${RUTA_RETENCIONES}/${id}/periodo`, {
      periodo: mesDe(-3),
      motivo: 'x',
    });

    expect(alRegistrar.cuerpo.error.codigo).toBe('periodo_de_aplicacion_invalido');
    expect(alCambiar.cuerpo.error.codigo).toBe('periodo_de_aplicacion_invalido');
  });
});

describe('el mes que toca ya está declarado', () => {
  it('3: se pregunta, con el control encendido se reabre, y al rectificar la foto queda en Q1,820.00', async () => {
    const escenario = await escenarioConAgente(entorno, 'lvnuevedeclarado');
    const dueño = escenario.cuenta.propietario;
    const resto = [{ conceptoDeIngresoId: escenario.conceptoId, total: '44800.00' }];
    const id = await facturaDe(escenario, dia(MES_2, 20));
    const otraVenta = documentoDeVentaDePrueba(escenario, {
      clienteId: null,
      lineas: resto,
      fechaEmision: dia(MES_2, 21),
    });
    expect((await dueño.post(RUTA_DOCUMENTOS_DE_VENTA, otraVenta)).estado).toBe(201);
    const primera = await declarar(dueño, MES_2, DECLARACION);
    const foto = (r: typeof primera) => r.cuerpo.declaracion.foto.remanentes.impuestoAPagar;

    const sinElegir = await anotarConstancia(escenario, id);
    await dueño.post(`${RUTA_PERIODOS}/control/encender`, { motivo: 'Prueba' });
    const encendido = await anotarConstancia(escenario, id, { mesElegido: 'factura' });
    await dueño.post(`${RUTA_PERIODOS}/control/apagar`, { motivo: 'Prueba' });
    const enElOtro = await anotarConstancia(escenario, id, { mesElegido: 'constancia', motivoDelPeriodo: 'Contador' });
    const sinTocar = await declarar(dueño, MES_2, DECLARACION);
    await dueño.post(`${RUTA_CONSTANCIAS}/${enElOtro.cuerpo.resultado.id}/anular`, { motivo: 'x' });
    const rectificar = await anotarConstancia(escenario, id, { mesElegido: 'factura' });
    const otraVez = await declarar(dueño, MES_2, DECLARACION);

    expect(foto(primera)).toBe('2000.00');
    expect(sinElegir.cuerpo.error).toMatchObject({
      codigo: 'periodo_de_aplicacion_declarado',
      detalles: { razon: 'elegir', declarados: [{ periodo: MES_2, bloquea: false }] },
    });
    expect(encendido.cuerpo.error).toMatchObject({ detalles: { razon: 'reabrir' } });
    expect(enElOtro.estado, JSON.stringify(enElOtro.cuerpo)).toBe(201);
    expect(foto(sinTocar)).toBe('2000.00');
    expect(rectificar.estado, JSON.stringify(rectificar.cuerpo)).toBe(201);
    expect(foto(otraVez)).toBe('1820.00');
    await reabrir(dueño, MES_2);
  });
});

/**
 * Lo que el aviso no debe contar en ese mes: una al Estado, una de ISR, otra con su constancia y otra en cero.
 */
async function loQueNoSePide(escenario: EscenarioDeVentas, mes: string) {
  const estado = await conOtroCliente(escenario, 'Ministerio de avisos', { agenteDeRetencionIva: 'sector_publico' });
  const delEstado = await registrarFactura(estado, dia(mes, 13), '112000.00');
  const isr = await escenario.cuenta.propietario.post(RUTA_RETENCIONES, {
    documentoId: delEstado.id,
    regla: 'isr_opcional_simplificado',
    base: '100000.00',
    monto: '6400.00',
  });
  expect(delEstado.retenciones.map((r) => r.regla)).toEqual(['iva_sector_publico']);
  expect(isr.estado, JSON.stringify(isr.cuerpo)).toBe(201);
  const conPapel = await facturaDe(escenario, dia(mes, 14));
  expect((await anotarConstancia(escenario, conPapel)).estado).toBe(201);
  const enCero = await facturaDe(escenario, dia(mes, 15));
  const ajuste = { monto: '0.00', motivo: 'No retuvo' };
  const ajustada = await escenario.cuenta.propietario.post(`${RUTA_RETENCIONES}/${enCero}/ajustar`, ajuste);
  expect(ajustada.estado, JSON.stringify(ajustada.cuerpo)).toBe(200);
}

describe('aviso de las constancias que faltan al declarar', () => {
  it('17 y 18: cuenta solo las de privados sin constancia, no va en la foto y solo sale con la factura', async () => {
    const mes = mesDe(-5);
    const tresSinConstancia = async (escenario: EscenarioDeVentas) => {
      for (const numero of [10, 11, 12]) await facturaDe(escenario, dia(mes, numero));
    };
    await tresSinConstancia(conFactura);
    await loQueNoSePide(conFactura, mes);
    await tresSinConstancia(conConstancia);

    const declarada = await declarar(propietario(), mes);
    const sinAviso = await declarar(conConstancia.cuenta.propietario, mes);
    const ficha = await detalleDe(propietario(), mes);

    const mensaje = /^Faltan las constancias de 3 facturas de .+ \(Q540\.00 retenidos\)/;
    expect(declarada.cuerpo.avisos).toEqual(expect.arrayContaining([expect.stringMatching(mensaje)]));
    expect(ficha.revision).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: 'constancias_por_pedir', cantidad: 3 })]),
    );
    expect(JSON.stringify(declarada.cuerpo.declaracion.foto)).not.toContain('constancias_por_pedir');
    // Solo resta la que ya tiene constancia.
    expect(retenidoEnLaFoto(declarada)).toBe('180.00');
    expect(retenidoEnLaFoto(sinAviso)).toBe('0.00');
    expect(JSON.stringify(sinAviso.cuerpo.avisos)).not.toContain('constancia');
  });
});
