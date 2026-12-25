import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AVISO_DEL_SOBRANTE_DEL_DIA } from '../../../dominio/conteos/papeles-atrasados.js';
import { hashDelCobroDirecto } from '../../../dominio/cobros/controles-del-directo.js';
import { EfectivoDirectoEnMemoria } from '../../../pruebas/dobles-del-efectivo-directo.js';
import { EscenarioDeCobros, HOY_DE_PRUEBA } from '../../../pruebas/escenario-de-cobros.js';
import { ReporteDeCobrosDirectos } from './reporte-de-cobros-directos.js';
import type { PeticionDeCobro } from '../../apoyo/cobros/peticion-de-cobro.js';
import type { LineaDeDevolucionDelReporte } from '../../puertos/puertos-del-efectivo-directo.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { DineroGuardadoEnMemoria } from '../../../pruebas/dobles-de-depositos.js';

const operador = operadorDePrueba();
let e: EscenarioDeCobros;

beforeEach(() => {
  e = new EscenarioDeCobros();
});

const SIN_REVISION = {
  ventasAnuladas: async () => [],
  registradoDespuesDelCorte: async () => [],
  faltantesPorPersona: async () => [],
  salidaAlDepositar: async () => ({
    salioCentavos: 0,
    depositadoCentavos: 0,
    faltanteCentavos: 0,
    sobranteCentavos: 0,
  }),
};

const SIN_CONTROL = {
  salidas: async () => [],
  conteos: async () => [],
  ajustes: async () => [],
  anotadoDespuesDeUnAjuste: async () => [],
};

describe('cobro directo (§24.8-E)', () => {
  const directo = (cambios: Partial<PeticionDeCobro> = {}) =>
    e.pedido({ forma: 'directo', medio: 'efectivo', cuentaBancariaId: undefined, ...cambios });

  it('sin permiso, no se registra', async () => {
    const cargo = e.factura();
    const sinPermiso = directo({ puedeCobrarDirecto: false, aplicaciones: [{ cargoId: cargo.id, monto: '1.00' }] });
    await expect(e.caso().ejecutar(operador, sinPermiso)).rejects.toMatchObject({ codigo: 'sin_permiso' });
  });

  it('sobre el tope pide la segunda persona; con su autorización se registra, se audita y su uso es único', async () => {
    const cargo = e.factura();
    e.configuracion.tope = 5000;
    const llevar = (autorizacionId?: string) =>
      e
        .caso()
        .ejecutar(
          operador,
          directo({ autorizacionId, aplicaciones: [{ cargoId: cargo.id, monto: '60.00' }], monto: '60.00' }),
        );
    await expect(llevar()).rejects.toMatchObject({ codigo: 'cobro_directo_sin_segunda_persona' });
    const autorizacionId = crypto.randomUUID();
    e.autorizaciones.vigentes.set(autorizacionId, {
      accion: 'cobro_directo_sobre_tope',
      hash: hashDelCobroDirecto({
        ...{ clienteId: e.cliente, montoCentavos: 6000, medio: 'efectivo', fecha: HOY_DE_PRUEBA },
        documentos: [{ cargoId: cargo.id, montoCentavos: 6000 }],
      }),
    });
    const cobro = await llevar(autorizacionId);
    expect(cobro).toMatchObject({ forma: 'directo', medio: 'efectivo', monto: '60.00' });
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.cobros:crear']);
    await expect(llevar(autorizacionId)).rejects.toMatchObject({ codigo: 'cobro_directo_sin_segunda_persona' });
  });

  it('frente a un conteo ajustado: avisa al cobrar efectivo, o lo rechaza si es anterior a un sobrante', async () => {
    e.configuracion.tope = 100_000;
    const cobrar = () => e.caso().ejecutar(operador, directo({ monto: '50.00', anticipo: { naturaleza: 'bien' } }));
    e.ajustesDeConteo.vigentes = [{ tipo: 'sobrante', fecha: HOY_DE_PRUEBA }];
    expect((await cobrar()).avisos).toContain(AVISO_DEL_SOBRANTE_DEL_DIA);
    e.ajustesDeConteo.vigentes = [{ tipo: 'sobrante', fecha: '2999-01-01' }];
    await expect(cobrar()).rejects.toMatchObject({ codigo: 'dinero_ya_anotado_como_sobrante' });
  });

  it('bajo el tope no pide autorización, pero igual deja rastro y el efectivo queda por depositar', async () => {
    e.configuracion.tope = 10000;
    const cobro = await e.caso().ejecutar(operador, directo({ monto: '50.00', anticipo: { naturaleza: 'bien' } }));
    expect(cobro).toMatchObject({ forma: 'directo', saldoAFavor: '50.00' });
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.cobros:crear']);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({
      destinoDelDinero: 'valores_por_depositar',
      esAnticipo: true,
    });
  });

  it('con la caja y Bancos activos no está disponible; sin Bancos admite cheque con referencia y banco', async () => {
    const con = (cambios: Partial<PeticionDeCobro>) =>
      e.caso().ejecutar(operador, directo({ anticipo: { naturaleza: 'bien' }, ...cambios }));
    e.entorno.caja = true;
    await expect(con({})).rejects.toMatchObject({ codigo: 'cobro_directo_no_disponible' });
    e.entorno.bancos = false;
    await expect(con({ medio: 'cheque' })).rejects.toMatchObject({ codigo: 'dato_de_cobro_faltante' });
    e.configuracion.tope = 99999999;
    const cobro = await con({ medio: 'cheque', referencia: '0045', bancoDelCheque: 'Banrural' });
    expect(cobro).toMatchObject({ medio: 'cheque', referencia: '0045', bancoDelCheque: 'Banrural' });
  });
});

describe('reintento del cobro (clave de idempotencia)', () => {
  const anticipo = (claveDeIdempotencia: string, monto = '50.00') =>
    e.pedido({
      ...{ forma: 'directo', medio: 'efectivo', cuentaBancariaId: undefined, monto, claveDeIdempotencia },
      anticipo: { naturaleza: 'bien' },
    });

  it('la misma clave con el mismo contenido responde el mismo recibo; con otro, es un error', async () => {
    e.configuracion.tope = 10000;
    const clave = crypto.randomUUID();
    const primero = await e.caso().ejecutar(operador, anticipo(clave));
    const reintento = await e.caso().ejecutar(operador, { ...anticipo(clave), autorizacionId: crypto.randomUUID() });
    expect(reintento.id).toBe(primero.id);
    expect(e.cobros.cobros).toHaveLength(1);
    await expect(e.caso().ejecutar(operador, anticipo(clave, '51.00'))).rejects.toMatchObject({
      codigo: 'clave_de_idempotencia_reutilizada',
    });
  });

  it('lo que falló por falta de autorización no quedó guardado y se reenvía con la misma clave', async () => {
    const clave = crypto.randomUUID();
    await expect(e.caso().ejecutar(operador, anticipo(clave))).rejects.toMatchObject({
      codigo: 'cobro_directo_sin_segunda_persona',
    });
    e.configuracion.tope = 10000;
    await expect(e.caso().ejecutar(operador, anticipo(clave))).resolves.toMatchObject({ monto: '50.00' });
  });
});

describe('anticipos con la empresa en factura obligatoria', () => {
  it('rechaza el anticipo de un bien y deja pasar el de un servicio, con su recibo único', async () => {
    e.configuracion.tratamiento = 'factura_obligatoria';
    const deUnBien = e.pedido({ anticipo: { naturaleza: 'bien' } });
    await expect(e.caso().ejecutar(operador, deUnBien)).rejects.toMatchObject({ codigo: 'anticipo_sin_factura' });
    const autorizacionFel = crypto.randomUUID();
    const servicio = e.pedido({
      anticipo: {
        naturaleza: 'servicio',
        fechaPactadaDePrestacion: '2026-09-01',
        autorizacionFel,
        serie: 'RA',
        numero: '4',
      },
    });
    const cobro = await e.caso().ejecutar(operador, servicio);
    expect(cobro.anticipo).toMatchObject({ autorizacionFel, serie: 'RA', numero: '4' });
    expect(cobro.avisos.some((aviso) => aviso.includes('Criterio'))).toBe(false);
    await expect(e.caso().ejecutar(operador, servicio)).rejects.toMatchObject({ codigo: 'dte_de_anticipo_repetido' });
  });
});

describe('reporte «Cobrado sin caja ni banco»', () => {
  it('el saldo por depositar suma lo anterior al período y el total del período va aparte', async () => {
    e.configuracion.tope = 99999999;
    const cobrar = (fecha: string) =>
      e.caso().ejecutar(
        operador,
        e.pedido({
          forma: 'directo',
          medio: 'efectivo',
          cuentaBancariaId: undefined,
          fecha,
          monto: '70.00',
          anticipo: { naturaleza: 'bien' },
        }),
      );
    const efectivo = new EfectivoDirectoEnMemoria(e.cobros);
    await cobrar('2026-03-11');
    await cobrar('2026-03-20');
    const reporte = await new ReporteDeCobrosDirectos({
      guardia: guardiaDePrueba(),
      cobros: e.cobros,
      efectivo,
      dinero: Object.assign(new DineroGuardadoEnMemoria(), { saldo: 14000 }),
      configuracion: e.configuracion,
      rastroDelTope: { ultimoCambio: () => Promise.resolve(null) },
      revision: SIN_REVISION,
      guardado: SIN_CONTROL,
      libroDeVentas: { estaActivo: async () => false },
    }).ejecutar(operador, { desde: '2026-03-15', hasta: '2026-03-20' });
    expect(reporte).toMatchObject({ valoresPorDepositar: '140.00', efectivoYChequesDelPeriodo: '70.00' });
    expect(reporte.cobros).toHaveLength(1);
    expect(reporte.cuadre).toEqual({
      saldoAnterior: '70.00',
      cobrado: '70.00',
      anuladoDeRecibosAnteriores: '0.00',
      rechazadoDeRecibosAnteriores: '0.00',
      devueltoEnEfectivo: '0.00',
      devolucionesAnterioresAnuladas: '0.00',
      depositado: '0.00',
      depositosAnterioresAnulados: '0.00',
      diferenciaPorRevisar: '0.00',
      valoresPorDepositar: '140.00',
    });
  });

  it('lista las devoluciones y totaliza aparte lo que no baja el efectivo; lo anulado no suma', async () => {
    const linea = (cambios: Partial<LineaDeDevolucionDelReporte>): LineaDeDevolucionDelReporte => ({
      devolucionId: crypto.randomUUID(),
      motivo: 'Pagó de más',
      recibidoPor: 'El cliente',
      cobradoPor: 'Ana',
      autoaprobada: false,
      autorizador: null,
      fecha: '2026-03-18',
      numero: 1,
      anioDeNumero: 2026,
      clienteNombre: 'Cliente',
      cobroId: null,
      recibo: 'NC-1',
      fechaDelRecibo: '2026-03-11',
      clases: ['formal'],
      medio: 'efectivo',
      referencia: null,
      montoCentavos: 1000,
      registradoPor: 'Ana',
      autorizadoPor: 'Berta',
      delDueno: false,
      hojaArchivada: false,
      fechaDeAnulacion: null,
      ...cambios,
    });
    const efectivo = new EfectivoDirectoEnMemoria(e.cobros);
    efectivo.devoluciones = [
      linea({}),
      linea({ medio: 'cheque', montoCentavos: 500 }),
      linea({ fechaDeAnulacion: '2026-03-19' }),
    ];
    const reporte = await new ReporteDeCobrosDirectos({
      guardia: guardiaDePrueba(),
      cobros: e.cobros,
      efectivo,
      dinero: new DineroGuardadoEnMemoria(),
      configuracion: e.configuracion,
      rastroDelTope: { ultimoCambio: () => Promise.resolve(null) },
      revision: SIN_REVISION,
      guardado: SIN_CONTROL,
      libroDeVentas: { estaActivo: async () => false },
    }).ejecutar(operador, { desde: '2026-03-15', hasta: '2026-03-20' });
    expect(reporte).toMatchObject({ totalDevueltoEnEfectivo: '10.00', totalDevueltoPorOtrosMedios: '5.00' });
    expect(reporte.devoluciones.map(({ anulada, bajaElEfectivo }) => [anulada, bajaElEfectivo])).toEqual([
      [false, true],
      [false, false],
      [true, true],
    ]);
    expect(reporte.devoluciones[0]).toMatchObject({ monto: '10.00', autorizadoPor: 'Berta', registradoPor: 'Ana' });
  });
});
