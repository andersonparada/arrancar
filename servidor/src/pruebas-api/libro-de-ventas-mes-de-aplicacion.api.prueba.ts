/**
 * LV-9 por la API: el mes en que se resta la retención de IVA según la opción de cada empresa, el mes declarado, la
 * variable auditada y el aviso de las constancias que faltan al declarar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { declarar, detalleDe, mesDe, reabrir, RUTA_PERIODOS } from './soporte/escenario-de-periodos.js';
import { RUTA_CONSTANCIAS, RUTA_RETENCIONES } from './soporte/escenario-de-retenciones-de-venta.js';
import {
  documentoDeVentaDePrueba,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import {
  anotarConstancia,
  dia,
  escenarioConAgente,
  facturaDe,
  MES_1,
  MES_2,
  periodoGuardado,
  ponerMesDePrivados,
} from './soporte/escenario-del-mes-de-la-retencion.js';

const entorno = usarEntornoApi();
let conFactura: EscenarioDeVentas;
let conConstancia: EscenarioDeVentas;

const DECLARACION = { remanenteDeCreditoAnterior: '4000.00' };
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

describe('aviso de las constancias que faltan al declarar', () => {
  it('17 y 18: sale en la ficha y al declarar, no en la foto, y solo con la factura', async () => {
    const mes = mesDe(-5);
    const otroMes = async (escenario: EscenarioDeVentas) => {
      for (const numero of [10, 11, 12]) await facturaDe(escenario, dia(mes, numero));
      return declarar(escenario.cuenta.propietario, mes);
    };

    const declarada = await otroMes(conFactura);
    const sinAviso = await otroMes(conConstancia);
    const ficha = await detalleDe(propietario(), mes);

    const mensaje = 'Faltan las constancias de 3 facturas';
    expect(declarada.cuerpo.avisos).toEqual(expect.arrayContaining([expect.stringContaining(mensaje)]));
    expect(ficha.revision).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: 'constancias_por_pedir', cantidad: 3 })]),
    );
    expect(JSON.stringify(declarada.cuerpo.declaracion.foto)).not.toContain('constancias_por_pedir');
    const retenido = declarada.cuerpo.declaracion.foto.ventas[0].cifras.find(
      (c: { clave: string }) => c.clave === 'retenciones_de_iva',
    );
    expect(retenido.valor).toBe('0.00');
    expect(JSON.stringify(sinAviso.cuerpo.avisos)).not.toContain('constancia');
    expect(MES_1 > mes).toBe(true);
  });
});
