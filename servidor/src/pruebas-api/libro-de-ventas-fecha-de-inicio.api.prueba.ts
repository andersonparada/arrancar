/**
 * LV-9 por la API: el cambio de la fecha de inicio revisa el libro, las notas sobre facturas del sistema anterior y las
 * retenciones de saldos iniciales; y el ISR de un saldo inicial no lo bloquea ningún mes declarado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { declarar, mesDe, RUTA_PERIODOS } from './soporte/escenario-de-periodos.js';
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
  informarSaldoInicial,
  MES_1,
  MES_2,
  periodoGuardado,
  ponerInicio,
  retenidoEnLaFoto,
} from './soporte/escenario-del-mes-de-la-retencion.js';

const entorno = usarEntornoApi();
let notas: EscenarioDeVentas;
let retenciones: EscenarioDeVentas;

const anterior = { serie: 'A', numero: '9', fecha: dia(MES_2, 15) };
const nota = (escenario: EscenarioDeVentas) =>
  documentoDeVentaDePrueba(escenario, {
    tipo: 'nota_de_credito',
    ivaDelDte: '0.00',
    facturaAnterior: anterior,
    serie: 'N',
    numero: '1',
  });

beforeAll(async () => {
  notas = await escenarioConAgente(entorno, 'lvnuevenotas');
  retenciones = await escenarioConAgente(entorno, 'lvnuevesaldos');
  for (const escenario of [notas, retenciones]) expect((await ponerInicio(escenario, MES_1)).estado).toBe(200);
});

describe('la fecha de inicio', () => {
  it('16: no se mueve dejando fuera una factura del libro', async () => {
    const escenario = await escenarioConAgente(entorno, 'lvnuevelibro');
    await facturaDe(escenario, dia(MES_2, 20));

    const rechazada = await ponerInicio(escenario, MES_1);

    expect(rechazada.cuerpo.error).toMatchObject({
      codigo: 'documentos_antes_de_la_fecha_de_inicio',
      detalles: { cantidad: 1, primera: dia(MES_2, 20) },
    });
  });

  it('19 a 21: una nota sobre una factura anterior impide adelantarla hasta esa factura', async () => {
    const propietario = notas.cuenta.propietario;
    const creada = await propietario.post(RUTA_DOCUMENTOS_DE_VENTA, nota(notas));
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);

    const permitida = await ponerInicio(notas, dia(MES_2, 16));
    const enSuFecha = await ponerInicio(notas, dia(MES_2, 15));
    const antes = await ponerInicio(notas, MES_2);
    await propietario.post(`${RUTA_DOCUMENTOS_DE_VENTA}/${creada.cuerpo.documento.id}/anular`, {
      causa: 'error_de_captura',
      motivo: 'x',
    });
    const anulada = await ponerInicio(notas, MES_2);
    const factura = await propietario.post(
      RUTA_DOCUMENTOS_DE_VENTA,
      documentoDeVentaDePrueba(notas, { serie: 'A', numero: '9', fechaEmision: anterior.fecha }),
    );
    const otraVez = await propietario.post(RUTA_DOCUMENTOS_DE_VENTA, {
      ...nota(notas),
      facturaAnterior: undefined,
      // Con la factura en el sistema, el IVA lo calcula Arrancar.
      ivaDelDte: undefined,
      documentoAfectadoId: factura.cuerpo.documento?.id,
    });

    expect(permitida.estado, JSON.stringify(permitida.cuerpo)).toBe(200);
    for (const rechazada of [enSuFecha, antes]) {
      expect(rechazada.cuerpo.error).toMatchObject({
        codigo: 'notas_con_factura_desde_la_fecha_de_inicio',
        detalles: { cantidad: 1, muestra: [{ serie: 'N', numero: '1' }] },
      });
    }
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
  });

  it('24, 22 y 23: el saldo inicial es anterior a ella y sus retenciones la sujetan; las de otra empresa no', async () => {
    const otra = await retenciones.cuenta.propietario.post('/api/empresas', { nombre: 'Hermana de saldos' });
    const enSuFecha = await informarSaldoInicial(retenciones, MES_1);
    const informada = await informarSaldoInicial(retenciones, dia(MES_2, 15));

    const rechazada = await ponerInicio(retenciones, MES_2);
    const deLaHermana = await retenciones.cuenta.propietario.put(`/api/empresas/${otra.cuerpo.id}/carga-inicial`, {
      fechaDeInicio: MES_2,
    });
    await retenciones.cuenta.propietario.post(`${RUTA_RETENCIONES}/${informada.cuerpo.resultado.id}/anular`, {
      motivo: 'x',
    });
    const permitida = await ponerInicio(retenciones, MES_2);

    expect(enSuFecha.cuerpo.error.codigo).toBe('retencion_invalida');
    expect(informada.estado, JSON.stringify(informada.cuerpo)).toBe(201);
    expect(rechazada.cuerpo.error).toMatchObject({
      codigo: 'retenciones_de_saldo_inicial_desde_la_fecha_de_inicio',
      detalles: { cantidad: 1, muestra: [{ referencia: 'A-100', fecha: dia(MES_2, 15) }] },
    });
    expect(deLaHermana.estado, JSON.stringify(deLaHermana.cuerpo)).toBe(200);
    expect(permitida.estado, JSON.stringify(permitida.cuerpo)).toBe(200);
    expect((await ponerInicio(retenciones, MES_1)).estado).toBe(200);
  });
});

describe('retenciones de saldos iniciales', () => {
  it('13: proponen el mes de la constancia; con el de su factura no entran en ninguna declaración', async () => {
    const escenario = await escenarioConAgente(entorno, 'lvnuevetrece');
    const propietario = escenario.cuenta.propietario;
    expect((await ponerInicio(escenario, MES_1)).estado).toBe(200);
    const informada = await informarSaldoInicial(escenario, dia(MES_2, 15), { referenciaDeSaldoInicial: 'B-1' });
    const id = informada.cuerpo.resultado.id as string;

    const propuesta = await anotarConstancia(escenario, id);
    const conElPropuesto = await declarar(propietario, MES_1);
    await propietario.post(`${RUTA_CONSTANCIAS}/${propuesta.cuerpo.resultado.id}/anular`, { motivo: 'x' });
    const elegida = await anotarConstancia(escenario, id, { mesElegido: 'factura', motivoDelPeriodo: 'Ya se restó' });
    const sinElMes = await declarar(propietario, MES_1);
    const delMesDeLaFactura = await declarar(propietario, MES_2);

    expect(propuesta.cuerpo.resultado.retenciones[0].periodoDeAplicacion).toBe(MES_1);
    expect(propuesta.cuerpo.avisos).toEqual([expect.stringContaining('anterior a la fecha de inicio')]);
    expect(elegida.estado, JSON.stringify(elegida.cuerpo)).toBe(201);
    expect(await periodoGuardado(id)).toBe(MES_2);
    expect(retenidoEnLaFoto(conElPropuesto)).toBe('180.00');
    expect(retenidoEnLaFoto(sinElMes)).toBe('0.00');
    // Anterior a la fecha de inicio: esa declaración no lleva las cifras de ventas.
    expect(delMesDeLaFactura.estado, JSON.stringify(delMesDeLaFactura.cuerpo)).toBe(200);
    expect(retenidoEnLaFoto(delMesDeLaFactura)).toBeUndefined();
  });

  it('el ISR de un saldo inicial se ajusta, cambia de período y se anula con ese mes declarado y el control encendido', async () => {
    const informada = await informarSaldoInicial(retenciones, dia(MES_2, 15), {
      referenciaDeSaldoInicial: 'C-1',
      regla: 'isr_opcional_simplificado',
      base: '10000.00',
      monto: '500.00',
    });
    const ruta = `${RUTA_RETENCIONES}/${informada.cuerpo.resultado.id}`;
    const propietario = retenciones.cuenta.propietario;
    expect((await declarar(propietario, MES_2)).estado).toBe(200);
    await propietario.post(`${RUTA_PERIODOS}/control/encender`, { motivo: 'Prueba' });

    const ajustada = await propietario.post(`${ruta}/ajustar`, { monto: '450.00', motivo: 'Mal escrita' });
    const movida = await propietario.post(`${ruta}/periodo`, { periodo: HOY, motivo: 'Mal escrita' });
    const devuelta = await propietario.post(`${ruta}/periodo`, { periodo: mesDe(-2), motivo: 'Mal escrita' });
    const anulada = await propietario.post(`${ruta}/anular`, { motivo: 'Mal escrita' });
    await propietario.post(`${RUTA_PERIODOS}/control/apagar`, { motivo: 'Prueba' });

    expect([ajustada.estado, movida.estado, devuelta.estado, anulada.estado]).toEqual([200, 200, 200, 200]);
  });
});
