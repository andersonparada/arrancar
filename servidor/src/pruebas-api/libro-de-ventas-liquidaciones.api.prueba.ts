/**
 * Cómo se liquida un documento de venta sin destino (VYC-0L, §24.10-L): registrar con su reparto, la cuenta bancaria
 * de Bancos, anular con su contrapartida, lo que borra o impide borrar el documento y «Reflejar anulación de la SAT»
 * con el destino desactivado (§24.8-A). La cartera falsa se instala apagada: el libro no manda nada a nadie.
 */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { bdPropietario } from '../modulos/core/base-datos/sembrado-de-prueba.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { filaDeEmitidos, subirEmitidos, xlsDeEmitidos } from './soporte/escenario-de-bandeja-de-ventas.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import {
  documentoDeVentaDePrueba,
  instalarCarteraFalsa,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type CarteraFalsa,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;
let conBancos: EscenarioDeVentas;
let cartera: CarteraFalsa;

const propietario = (): ClienteApi => escenario.cuenta.propietario;
const caja = (monto = '1120.00') => ({ clase: 'valores_por_depositar', monto });

const registrar = (liquidacion: unknown, cambios: Record<string, unknown> = {}, de = escenario) =>
  de.cuenta.propietario.post(RUTA, documentoDeVentaDePrueba(de, { liquidacion, ...cambios }));

const filasDe = (documentoId: string) =>
  consultar<{ momento: string; clase: string; monto: string; cuenta_bancaria_id: string | null }>(
    `select momento, clase, monto, cuenta_bancaria_id from libro_de_ventas.liquidaciones_de_documento
     where documento_id = $1 order by momento, clase`,
    [documentoId],
  );

beforeAll(async () => {
  cartera = instalarCarteraFalsa();
  cartera.instalada = false;
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasliquida');
  conBancos = await prepararEscenarioDeVentas(entorno, 'ventasliquidab', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'bancos',
  ]);
});

afterAll(() => vi.restoreAllMocks());

describe('registrar con su liquidación', () => {
  it('guarda cada clase con su monto y la ficha las trae', async () => {
    const respuesta = await registrar([caja('1000.00'), { clase: 'por_cobrar_sin_cartera', monto: '120.00' }]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.documento.liquidaciones).toHaveLength(2);
    expect(await filasDe(respuesta.cuerpo.documento.id)).toEqual([
      expect.objectContaining({ momento: 'registro', clase: 'por_cobrar_sin_cartera', monto: '120.00' }),
      expect.objectContaining({ momento: 'registro', clase: 'valores_por_depositar', monto: '1000.00' }),
    ]);
  });

  it('las clases de caja no se aceptan desde la ruta: solo llegan con turno desde Ventas y cobros', async () => {
    const contado = await registrar([{ clase: 'contado_caja', monto: '1120.00' }], { serie: 'LQ', numero: 'caja1' });
    const devolucion = await registrar([{ clase: 'devuelto_caja', monto: '1120.00' }]);

    expect(contado.estado).toBe(400);
    expect(contado.cuerpo.error.codigo).toBe('clase_de_caja_sin_turno');
    expect(devolucion.estado).toBe(400);
    expect(devolucion.cuerpo.error.codigo).toBe('clase_de_liquidacion_no_corresponde');
  });

  it('sin liquidación el documento se registra como siempre', async () => {
    const respuesta = await registrar(undefined);

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo.documento.liquidaciones).toEqual([]);
  });

  it('una suma que no cuadra, o una clase que no es de la factura, se rechaza y no deja el documento', async () => {
    const corta = await registrar([caja('1000.00')], { serie: 'LQ', numero: 'corta' });
    const devolucion = await registrar([{ clase: 'devuelto_caja', monto: '1120.00' }]);

    expect(corta.estado).toBe(422);
    expect(corta.cuerpo.error.codigo).toBe('liquidacion_no_cuadra');
    expect(devolucion.cuerpo.error.codigo).toBe('clase_de_liquidacion_no_corresponde');
    const guardados = await propietario().get(`${RUTA}?texto=corta`);
    expect(guardados.cuerpo.elementos).toEqual([]);
  });

  it('sin dinero: la compensación pide su motivo y el retiro, uno de la lista', async () => {
    const sinMotivo = await registrar([{ clase: 'compensacion', monto: '1120.00' }]);
    const retiro = await registrar([
      { clase: 'sin_contraprestacion', monto: '1120.00', motivoSinContraprestacion: 'autoconsumo' },
    ]);

    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_liquidacion_requerido');
    expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
  });

  it('con Bancos activo, la clase de banco pide una cuenta de la empresa', async () => {
    const cuentaId = await crearCuentaBancaria(conBancos.cuenta.propietario, 'Banco liquida');
    const banco = { clase: 'contado_banco', monto: '1120.00' };

    const sinCuenta = await registrar([banco], {}, conBancos);
    const ajena = await registrar([{ ...banco, cuentaBancariaId: crypto.randomUUID() }], {}, conBancos);
    const buena = await registrar([{ ...banco, cuentaBancariaId: cuentaId }], {}, conBancos);

    expect(sinCuenta.cuerpo.error.codigo).toBe('cuenta_bancaria_requerida');
    expect(ajena.estado).toBe(404);
    expect(buena.estado, JSON.stringify(buena.cuerpo)).toBe(201);
    expect(await filasDe(buena.cuerpo.documento.id)).toEqual([
      expect.objectContaining({ clase: 'contado_banco', cuenta_bancaria_id: cuentaId }),
    ]);
  });

  it('sin Bancos la cuenta no aplica', async () => {
    const respuesta = await registrar([{ ...caja(), clase: 'contado_banco', cuentaBancariaId: crypto.randomUUID() }]);

    expect(respuesta.cuerpo.error.codigo).toBe('cuenta_bancaria_no_aplica');
  });
});

describe('nota de abono que rebaja «Clientes sin auxiliar»', () => {
  const abonar = (documentoAfectadoId: string, monto: string) =>
    registrar([{ clase: 'rebaja_por_cobrar_sin_cartera', monto }], {
      tipo: 'nota_de_abono',
      serie: 'NAB',
      documentoAfectadoId,
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: monto }],
    });

  it('no pasa de lo que la factura debe, y sí entra lo que alcanza', async () => {
    const factura = (await registrar([{ clase: 'por_cobrar_sin_cartera', monto: '1120.00' }])).cuerpo.documento;

    const excede = await abonar(factura.id, '2000.00');
    const alcanza = await abonar(factura.id, '1000.00');
    const yaNoAlcanza = await abonar(factura.id, '200.00');

    expect(excede.cuerpo.error.codigo).toBe('rebaja_sin_saldo_sin_cartera');
    expect(alcanza.estado).toBe(201);
    expect(yaNoAlcanza.cuerpo.error.codigo).toBe('rebaja_sin_saldo_sin_cartera');
  });

  it('no rebaja una factura cobrada de contado', async () => {
    const contado = (await registrar([caja()])).cuerpo.documento;

    const respuesta = await abonar(contado.id, '100.00');

    expect(respuesta.cuerpo.error.codigo).toBe('rebaja_sin_saldo_sin_cartera');
  });
});

describe('anular un documento liquidado', () => {
  const anular = (id: string, cuerpo: Record<string, unknown> = {}) =>
    propietario().post(`${RUTA}/${id}/anular`, { causa: 'error_de_captura', motivo: 'Prueba', ...cuerpo });

  it('lo cobrado se devuelve con la clase del medio y la ficha trae la contrapartida', async () => {
    const original = (await registrar([caja('600.00'), { clase: 'tarjeta_por_liquidar', monto: '520.00' }])).cuerpo
      .documento;

    const respuesta = await anular(original.id, { liquidacion: { destinoDelDinero: 'devolver' } });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((await filasDe(original.id)).filter((f) => f.momento === 'anulacion').map((f) => f.clase)).toEqual([
      'devuelto_valores_por_depositar',
      'reverso_tarjeta_por_liquidar',
    ]);
    expect(respuesta.cuerpo.documento.liquidaciones).toHaveLength(4);
  });

  it('puede dejarlo como saldo a favor, y sin elegir no se anula', async () => {
    const aFavor = (await registrar([caja()])).cuerpo.documento;
    const sinElegir = (await registrar([caja()])).cuerpo.documento;

    await anular(aFavor.id, { liquidacion: { destinoDelDinero: 'saldo_a_favor' } });
    const respuesta = await anular(sinElegir.id);

    expect((await filasDe(aFavor.id)).map((f) => f.clase)).toEqual([
      'saldo_a_favor_sin_cartera',
      'valores_por_depositar',
    ]);
    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'destino_del_dinero_requerido' });
    expect(await filasDe(sinElegir.id)).toHaveLength(1);
    expect((await propietario().get(`${RUTA}/${sinElegir.id}`)).cuerpo.estado).toBe('vigente');
  });

  it('lo por cobrar sin cartera sale por su saldo pendiente, descontando lo dado de baja', async () => {
    const original = (await registrar([{ clase: 'por_cobrar_sin_cartera', monto: '1120.00' }])).cuerpo.documento;
    await bdPropietario.execute(sql`
      insert into libro_de_ventas.bajas_sin_cartera (empresa_id, documento_id, forma, clase, monto, fecha)
      select empresa_id, id, 'ingreso_a_cartera', 'por_cobrar_sin_cartera', 120.00, current_date from libro_de_ventas.documentos
      where id = ${original.id}`);

    await anular(original.id);

    const rebaja = (await filasDe(original.id)).find((f) => f.momento === 'anulacion');
    expect(rebaja).toMatchObject({ clase: 'rebaja_por_cobrar_sin_cartera', monto: '1000.00' });
  });
});

describe('eliminar un documento liquidado', () => {
  it('sus liquidaciones se van con él', async () => {
    const original = (await registrar([caja()])).cuerpo.documento;

    const eliminacion = await propietario().delete(`${RUTA}/${original.id}`);

    expect(eliminacion.estado).toBe(200);
    expect(await filasDe(original.id)).toEqual([]);
  });

  it('con una baja de «Clientes sin auxiliar» no se elimina', async () => {
    const original = (await registrar([{ clase: 'por_cobrar_sin_cartera', monto: '1120.00' }])).cuerpo.documento;
    await bdPropietario.execute(sql`
      insert into libro_de_ventas.bajas_sin_cartera (empresa_id, documento_id, forma, clase, monto, fecha)
      select empresa_id, id, 'ingreso_a_cartera', 'por_cobrar_sin_cartera', 1120.00, current_date from libro_de_ventas.documentos
      where id = ${original.id}`);

    const eliminacion = await propietario().delete(`${RUTA}/${original.id}`);

    expect(eliminacion.estado).toBe(422);
    expect((await propietario().get(`${RUTA}/${original.id}`)).estado).toBe(200);
  });
});

describe('reflejar la anulación de la SAT', () => {
  /** Un DTE anulado en la SAT que la bandeja ya trae, y la factura registrada con esa autorización. */
  async function facturaAnuladaEnLaSat() {
    const fila = filaDeEmitidos({ 'Marca de anulado': 'Si' });
    const autorizacion = fila[1]!;
    const subida = await subirEmitidos(propietario(), xlsDeEmitidos([fila]));
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    const registrada = await propietario().post(
      RUTA,
      documentoDeVentaDePrueba(escenario, { tipoDte: 'FACT', tipo: undefined, autorizacionFel: autorizacion }),
    );
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    return registrada.cuerpo.documento.id as string;
  }

  it('con el destino activo no aplica; apagado el módulo, anula con la fecha de la SAT y lo deja pendiente', async () => {
    cartera.instalada = true;
    const id = await facturaAnuladaEnLaSat();
    const conDestinoActivo = await propietario().post(`${RUTA}/${id}/reflejar-anulacion-sat`, {});
    cartera.instalada = false;

    const respuesta = await propietario().post(`${RUTA}/${id}/reflejar-anulacion-sat`, {});

    expect(conDestinoActivo.cuerpo.error.codigo).toBe('destino_activo_para_reflejar');
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.documento).toMatchObject({
      estado: 'anulado',
      anulacion: { causa: 'fel_anulada_en_la_sat' },
      anulacionPendienteEnDestinoEn: expect.any(String),
    });
    expect(cartera.avisosDeBaja).toEqual([]);
    const auditoria = await consultar(
      "select accion from core.auditoria where recurso = 'libro-de-ventas.documentos' and registro_id = $1",
      [id],
    );
    expect(auditoria).toEqual([{ accion: 'anular' }]);
  });

  it('un DTE que la bandeja no trae como anulado no se refleja', async () => {
    cartera.instalada = true;
    const respuesta = await registrar(undefined, { clienteId: escenario.clienteId });
    cartera.instalada = false;

    const intento = await propietario().post(`${RUTA}/${respuesta.cuerpo.documento.id}/reflejar-anulacion-sat`, {});

    expect(intento.cuerpo.error.codigo).toBe('anulacion_no_confirmada_por_la_sat');
  });
});
