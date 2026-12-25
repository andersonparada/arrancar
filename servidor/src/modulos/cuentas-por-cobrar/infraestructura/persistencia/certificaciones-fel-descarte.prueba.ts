/**
 * Prueba de integración contra PostgreSQL (VCJ-9): una certificación transcrita solo se descarta cuando su venta formal
 * ya está anulada; descartada no cambia más y deja libre la factura. Una venta anulada no revive.
 */
import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { AR002, ayudasDeCertificaciones, sembrarFormaFormal } from './certificaciones-fel.soporte.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  errorDePostgres,
  HOY,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { ventas } from './ventas.tablas.js';

let e: Escenario;
let formaFormal: string;

const { registrar, cambiar, delCertificador, siguienteNumero } = ayudasDeCertificaciones(() => e);

beforeAll(async () => {
  e = await armarEscenario('descarteprueba');
  formaFormal = await sembrarFormaFormal(e);
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const marca = () => ({ descartadaEn: sql`now()` as unknown as Date });

/** La certificación con su venta formal; anulada salvo que se pida vigente. */
async function conVenta({ anulada = true, cambios = {} } = {}) {
  const [certificacion] = await registrar(cambios);
  const [venta] = await insertarVenta(
    e,
    ventaDeControl(e, {
      clase: 'formal',
      formaId: formaFormal,
      numeracionId: null,
      numeroImpreso: null,
      estadoFiscal: 'transcrito',
      numero: siguienteNumero(),
      certificacionId: certificacion!.id,
    }),
  );
  if (anulada) await anularVenta(venta!.id);
  return { certificacion: certificacion!, ventaId: venta!.id };
}

const anularVenta = (ventaId: string) =>
  comoPropietario(
    `update cuentas_por_cobrar.ventas set estado = 'anulada', anulado_en = now(), anulado_por = $2,
       motivo_de_anulacion = 'Error', fecha_de_anulacion = $3 where id = $1`,
    [ventaId, e.usuarioA, HOY],
  );

const anulacionEnLaSat = {
  estadoSat: 'anulado' as const,
  anuladoEnLaSatEn: new Date(`${HOY}T18:00:00Z`),
  motivoDeAnulacionSat: 'Anulada en la SAT',
  medioDeAnulacion: 'transcripcion' as const,
};

describe('descartar una certificación transcrita', () => {
  it('con su venta anulada pasa, con la hora de la base y quien la descarta', async () => {
    const { certificacion } = await conVenta();

    const [fila] = await cambiar(certificacion.id, { descartadaEn: new Date('2000-01-01T00:00:00Z') });

    expect(fila!.descartadaEn!.getFullYear()).toBeGreaterThan(2000);
    expect(fila!.actualizadoPor).toBe(e.usuarioA);
  });

  it('no nace descartada ni se descarta sin venta o con la venta vigente', async () => {
    const naceDescartada = await errorDePostgres(registrar({ descartadaEn: new Date() }));
    const [suelta] = await registrar();
    const sinVenta = await errorDePostgres(cambiar(suelta!.id, marca()));
    const { certificacion } = await conVenta({ anulada: false });
    const vigente = await errorDePostgres(cambiar(certificacion.id, marca()));

    expect([naceDescartada?.code, sinVenta?.code, vigente?.code]).toEqual([AR002, AR002, AR002]);
  });

  it('quien no ve la caja de la venta no la descarta, y desde otra empresa no cambia nada', async () => {
    const { certificacion } = await conVenta();

    const otraCaja = await errorDePostgres(cambiar(certificacion.id, marca(), e.usuarioB));
    const otraEmpresa = await enTransaccionSegura({ ...contextoDe(e, e.usuarioA), empresaId: e.otraEmpresaId }, (tx) =>
      tx.update(certificacionesFel).set(marca()).where(eq(certificacionesFel.id, certificacion.id)).returning(),
    );

    expect(otraCaja?.code).toBe(AR002);
    expect(otraEmpresa).toHaveLength(0);
  });

  it('no cambia otra cosa a la vez, ni sin usuario, y descartada queda congelada', async () => {
    const { certificacion } = await conVenta();

    const conSerie = await errorDePostgres(cambiar(certificacion.id, { ...marca(), serie: 'ZZZZ' }));
    const sinUsuario = await errorDePostgres(
      comoPropietario('update cuentas_por_cobrar.certificaciones_fel set descartada_en = now() where id = $1', [
        certificacion.id,
      ]),
    );
    await cambiar(certificacion.id, marca());
    const quitar = await errorDePostgres(cambiar(certificacion.id, { descartadaEn: null }));
    const anotar = await errorDePostgres(cambiar(certificacion.id, anulacionEnLaSat));

    expect([conSerie?.code, sinUsuario?.code, quitar?.code, anotar?.code]).toEqual([AR002, AR002, AR002, AR002]);
  });

  it('descartada deja registrar la misma factura una vez más, no dos', async () => {
    const { certificacion } = await conVenta();
    await cambiar(certificacion.id, marca());
    const { autorizacion, serie, numero } = certificacion;

    await registrar({ autorizacion, serie, numero });
    const tercera = await errorDePostgres(registrar({ autorizacion }));

    expect(tercera?.constraint).toBe('certificaciones_fel_autorizacion_unica');
  });

  it('una anulada en la SAT no se descarta ni se registra de nuevo', async () => {
    const { certificacion } = await conVenta();
    await cambiar(certificacion.id, anulacionEnLaSat);

    const descartar = await errorDePostgres(cambiar(certificacion.id, marca()));
    const repetir = await errorDePostgres(registrar({ autorizacion: certificacion.autorizacion }));

    expect(descartar?.code).toBe(AR002);
    expect(repetir?.code).toBe('23505');
  });

  it.each([
    ['del certificador', async () => (await delCertificador())[0]!.id],
    ['de una venta de control', async () => (await registrar({ origen: 'venta_de_control' }))[0]!.id],
  ])('no descarta una %s', async (_caso, sembrar) => {
    const id = await sembrar();

    expect((await errorDePostgres(cambiar(id, marca())))?.code).toBe(AR002);
  });

  it('una venta anulada no vuelve a estar vigente', async () => {
    const { ventaId } = await conVenta();

    const revivir = await errorDePostgres(
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.update(ventas).set({ estado: 'vigente' }).where(eq(ventas.id, ventaId)),
      ),
    );

    expect(revivir?.code).toBe('23514');
  });

  it('la aplicación no borra ni cambia de dónde vino', async () => {
    const [fila] = await registrar({ autorizacion: randomUUID() });
    const conLaAplicacion = (trabajo: Parameters<typeof enTransaccionSegura>[1]) =>
      errorDePostgres(enTransaccionSegura(contextoDe(e, e.usuarioA), trabajo));
    const suya = eq(certificacionesFel.id, fila!.id);

    const borrar = await conLaAplicacion((tx) => tx.delete(certificacionesFel).where(suya));
    const origen = await conLaAplicacion((tx) =>
      tx.update(certificacionesFel).set({ origen: 'regularizacion' }).where(suya),
    );
    const medio = await conLaAplicacion((tx) =>
      tx.update(certificacionesFel).set({ medio: 'certificador' }).where(suya),
    );

    expect([borrar?.code, origen?.code, medio?.code]).toEqual(['42501', '42501', '42501']);
  });
});
