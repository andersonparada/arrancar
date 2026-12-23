import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { SolicitudDeLiquidacion } from '../../dto/solicitud-de-documento.js';
import {
  armarEscenarioDeVentas,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import { LiquidarSinDineroSinPermiso } from '../../errores.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

const pago = (cambios: Partial<SolicitudDeLiquidacion> = {}): SolicitudDeLiquidacion => ({
  clase: 'contado_caja',
  monto: '112.00',
  ...cambios,
});

const registrar = (liquidacion: SolicitudDeLiquidacion[] | null, cambios = {}, opciones = {}) =>
  e.registrar.ejecutar(e.operador, solicitudDeVenta({ liquidacion, ...cambios }), { conTurno: true, ...opciones });

const anular = (documentoId: string, liquidacion?: Parameters<typeof e.anular.ejecutar>[1]['liquidacion']) =>
  e.anular.ejecutar(e.operador, { documentoId, causa: 'error_de_captura', motivo: 'Mal capturada', liquidacion });

describe('registrar con liquidación', () => {
  it('sin turno rechaza la clase de caja y no deja nada guardado', async () => {
    await expect(registrar([pago()], {}, { conTurno: false })).rejects.toMatchObject({
      codigo: 'clase_de_caja_sin_turno',
    });
    expect(e.liquidaciones.filas).toEqual([]);
  });

  it('guarda cómo se liquidó el documento sin destino y lo lleva en el evento', async () => {
    const { documento } = await registrar([pago()]);

    expect(e.liquidaciones.filas).toMatchObject([
      { documentoId: documento.id, momento: 'registro', clase: 'contado_caja', monto: 11200 },
    ]);
    const registrado = e.publicadorEventos.publicados.find((x) => x.nombre === 'libro-de-ventas.documento_registrado');
    expect(registrado?.datos).toMatchObject({ liquidacion: [{ clase: 'contado_caja', montoCentavos: 11200 }] });
  });

  it('sin liquidación el documento queda sin liquidar y el evento la lleva vacía', async () => {
    await registrar(null);

    expect(e.liquidaciones.filas).toEqual([]);
    const registrado = e.publicadorEventos.publicados.find((x) => x.nombre === 'libro-de-ventas.documento_registrado');
    expect(registrado?.datos).toMatchObject({ liquidacion: [] });
  });

  it('rechaza una suma que no cuadra y no deja nada guardado', async () => {
    await expect(registrar([pago({ monto: '100.00' })])).rejects.toMatchObject({ codigo: 'liquidacion_no_cuadra' });
    expect(e.liquidaciones.filas).toEqual([]);
    expect(e.repositorio.guardados.size).toBe(0);
  });

  it('un documento que va a la cartera no se liquida', async () => {
    e.destinos.activosDeLaCuenta = ['cuentas-por-cobrar'];

    await expect(registrar([pago()])).rejects.toMatchObject({ codigo: 'liquidacion_con_destino' });
  });

  it('reparte lo recibido y lo que queda por cobrar sin cartera', async () => {
    await registrar([pago({ monto: '100.00' }), pago({ clase: 'por_cobrar_sin_cartera', monto: '12.00' })]);

    expect(e.liquidaciones.filas.map((f) => f.clase).sort()).toEqual(['contado_caja', 'por_cobrar_sin_cartera']);
  });

  describe('sin dinero', () => {
    const permuta = pago({ clase: 'en_especie', motivo: 'Cambio por insumos' });

    it('exige el permiso propio', async () => {
      await expect(registrar([permuta])).rejects.toBeInstanceOf(LiquidarSinDineroSinPermiso);
      await registrar([permuta], {}, { puedeLiquidarSinDinero: true });
      expect(e.liquidaciones.filas).toHaveLength(1);
    });
  });

  describe('banco', () => {
    const banco = pago({ clase: 'contado_banco', cuentaBancariaId: '77777777-7777-4777-8777-777777777777' });

    it('con Bancos activo exige una cuenta de la empresa', async () => {
      e.bancos.activo = true;
      await expect(registrar([pago({ clase: 'contado_banco' })])).rejects.toMatchObject({
        codigo: 'cuenta_bancaria_requerida',
      });
      await expect(registrar([banco])).rejects.toBeInstanceOf(RecursoNoEncontrado);
      e.bancos.cuentas.add(banco.cuentaBancariaId!);
      await registrar([banco]);
      expect(e.liquidaciones.filas[0]).toMatchObject({
        clase: 'contado_banco',
        cuentaBancariaId: banco.cuentaBancariaId,
      });
    });

    it('sin Bancos la cuenta queda nula', async () => {
      await registrar([pago({ clase: 'contado_banco' })]);
      expect(e.liquidaciones.filas[0]!.cuentaBancariaId).toBeNull();
    });
  });
});

describe('nota que rebaja «Clientes sin auxiliar»', () => {
  const nota = (
    facturaId: string | null,
    monto: string,
    tipo: 'nota_de_credito' | 'nota_de_abono' = 'nota_de_credito',
  ) =>
    registrar([pago({ clase: 'rebaja_por_cobrar_sin_cartera', monto })], {
      tipo,
      documentoAfectadoId: facturaId,
      lineas: [{ ...solicitudDeVenta().lineas[0]!, total: monto }],
    });

  it('exige que la factura tenga saldo suficiente por cobrar sin cartera', async () => {
    const { documento } = await registrar([pago({ clase: 'por_cobrar_sin_cartera' })]);
    // El saldo se mira con la nota ya guardada: los componentes ya cuentan su rebaja.
    const conLaRebaja = (rebajasDeNotas: number) =>
      e.liquidaciones.componentes.set(documento.id, {
        porCobrar: 11200,
        bajasVigentes: 8000,
        rebajasDeNotas,
        retencionesVigentes: 0,
        retencionesAlRegistrar: 0,
      });

    conLaRebaja(5000);
    await expect(nota(documento.id, '50.00')).rejects.toMatchObject({ codigo: 'rebaja_sin_saldo_sin_cartera' });
    conLaRebaja(3000);
    await nota(documento.id, '30.00');
  });

  it('con la factura que no la tiene, o sin factura, no se puede', async () => {
    const contado = await registrar([pago()]);

    await expect(nota(contado.documento.id, '50.00')).rejects.toMatchObject({ codigo: 'rebaja_sin_saldo_sin_cartera' });
  });

  describe('la nota de abono', () => {
    it('no rebaja más de lo que su factura debe', async () => {
      const { documento } = await registrar([pago({ clase: 'por_cobrar_sin_cartera' })]);
      e.liquidaciones.componentes.set(documento.id, {
        porCobrar: 11200,
        bajasVigentes: 0,
        rebajasDeNotas: 20000,
        retencionesVigentes: 0,
        retencionesAlRegistrar: 0,
      });

      await expect(nota(documento.id, '200.00', 'nota_de_abono')).rejects.toMatchObject({
        codigo: 'rebaja_sin_saldo_sin_cartera',
      });
    });

    it('no rebaja una factura que se cobró de contado', async () => {
      const contado = await registrar([pago()]);

      await expect(nota(contado.documento.id, '50.00', 'nota_de_abono')).rejects.toMatchObject({
        codigo: 'rebaja_sin_saldo_sin_cartera',
      });
    });

    it('rebaja cuando el saldo alcanza', async () => {
      const { documento } = await registrar([pago({ clase: 'por_cobrar_sin_cartera' })]);

      await nota(documento.id, '50.00', 'nota_de_abono');

      expect(e.liquidaciones.filas.at(-1)).toMatchObject({ clase: 'rebaja_por_cobrar_sin_cartera', monto: 5000 });
    });
  });

  it('rebaja y queda registrada', async () => {
    const { documento } = await registrar([pago({ clase: 'por_cobrar_sin_cartera' })]);

    await nota(documento.id, '50.00');

    expect(e.liquidaciones.filas.map((f) => [f.clase, f.monto])).toEqual([
      ['por_cobrar_sin_cartera', 11200],
      ['rebaja_por_cobrar_sin_cartera', 5000],
    ]);
  });
});

describe('anular un documento liquidado', () => {
  it('lo por cobrar sin cartera se rebaja por su saldo y el evento lleva la contrapartida', async () => {
    const { documento } = await registrar([pago({ clase: 'por_cobrar_sin_cartera' })]);
    e.liquidaciones.componentes.set(documento.id, {
      porCobrar: 11200,
      bajasVigentes: 4200,
      rebajasDeNotas: 0,
      retencionesVigentes: 0,
      retencionesAlRegistrar: 0,
    });

    await anular(documento.id);

    const contrapartida = e.liquidaciones.filas.filter((f) => f.momento === 'anulacion');
    expect(contrapartida).toMatchObject([{ clase: 'rebaja_por_cobrar_sin_cartera', monto: 7000 }]);
    const anulado = e.publicadorEventos.publicados.find((x) => x.nombre === 'libro-de-ventas.documento_anulado');
    expect(anulado?.datos).toMatchObject({
      liquidacion: [{ clase: 'rebaja_por_cobrar_sin_cartera', montoCentavos: 7000 }],
    });
  });

  it('lo cobrado de contado se devuelve con la clase del medio, o queda a favor del cliente', async () => {
    const devuelto = await registrar([
      pago({ monto: '60.00' }),
      pago({ clase: 'valores_por_depositar', monto: '52.00' }),
    ]);
    await anular(devuelto.documento.id, { destinoDelDinero: 'devolver' });
    const aFavor = await registrar([pago()]);
    await anular(aFavor.documento.id, { destinoDelDinero: 'saldo_a_favor' });

    const clases = (id: string) =>
      e.liquidaciones.filas.filter((f) => f.documentoId === id && f.momento === 'anulacion').map((f) => f.clase);
    expect(clases(devuelto.documento.id)).toEqual(['devuelto_valores_por_depositar']);
    expect(clases(aFavor.documento.id)).toEqual(['saldo_a_favor_sin_cartera']);
  });

  it('sin elegir el destino del dinero no se anula: el error lo pide en el campo de la liquidación', async () => {
    const { documento } = await registrar([pago()]);

    await expect(anular(documento.id)).rejects.toMatchObject({
      codigo: 'destino_del_dinero_requerido',
      detalles: { campo: 'liquidacion' },
    });
    expect(e.liquidaciones.filas.filter((f) => f.momento === 'anulacion')).toEqual([]);
  });

  it('lo sin dinero vuelve con la misma clase y su motivo', async () => {
    const retiro = pago({ clase: 'sin_contraprestacion', motivoSinContraprestacion: 'autoconsumo' });
    const { documento } = await registrar([retiro], {}, { puedeLiquidarSinDinero: true });

    await anular(documento.id);

    expect(e.liquidaciones.filas.filter((f) => f.momento === 'anulacion')).toMatchObject([
      { clase: 'sin_contraprestacion', motivoSinContraprestacion: 'autoconsumo', monto: 11200 },
    ]);
  });

  it('un documento sin liquidación se anula como siempre', async () => {
    const { documento } = await registrar(null);

    await anular(documento.id, { destinoDelDinero: 'devolver' });

    expect(e.liquidaciones.filas).toEqual([]);
  });
});
