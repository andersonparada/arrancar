import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba, RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { hashDelCobroDirecto } from '../../../dominio/cobros/controles-del-directo.js';
import { EscenarioDeCobros, HOY_DE_PRUEBA } from '../../../pruebas/escenario-de-cobros.js';
import { ReporteDeCobrosDirectos } from './leer-cobros.js';
import type { PeticionDeCobro } from '../../apoyo/cobros/peticion-de-cobro.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
let e: EscenarioDeCobros;

beforeEach(() => {
  e = new EscenarioDeCobros();
});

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
      hash: hashDelCobroDirecto({ clienteId: e.cliente, montoCentavos: 6000, medio: 'efectivo', fecha: HOY_DE_PRUEBA }),
    });
    const cobro = await llevar(autorizacionId);
    expect(cobro).toMatchObject({ forma: 'directo', medio: 'efectivo', monto: '60.00' });
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.cobros:crear']);
    await expect(llevar(autorizacionId)).rejects.toMatchObject({ codigo: 'cobro_directo_sin_segunda_persona' });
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
    await cobrar('2026-03-11');
    await cobrar('2026-03-20');
    const reporte = await new ReporteDeCobrosDirectos({
      guardia: guardiaDePrueba(),
      cobros: e.cobros,
      reloj: new RelojFijo(HOY_DE_PRUEBA),
    }).ejecutar(operador, { desde: '2026-03-15', hasta: '2026-03-20' });
    expect(reporte).toMatchObject({ valoresPorDepositar: '140.00', efectivoYChequesDelPeriodo: '70.00' });
    expect(reporte.cobros).toHaveLength(1);
  });
});
