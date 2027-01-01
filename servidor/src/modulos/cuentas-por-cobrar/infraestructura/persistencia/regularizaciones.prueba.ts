/**
 * Prueba de integración contra PostgreSQL: `regularizaciones` y `regularizacion_ventas` (§3.7, §9.11, §25.17.5): la
 * certificación que puede tomar una regularización (H3), el único por certificación y por venta vigente, la caja única,
 * los privilegios y el alcance por caja. Revisar con el primer cliente: nada de esto depende de un archivo real.
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { ayudasDeCertificaciones, sembrarFormaFormal } from './certificaciones-fel.soporte.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  HOY,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { regularizacionVentas, regularizaciones } from './regularizaciones.tablas.js';
import { type ventas } from './ventas.tablas.js';

let e: Escenario;
let formaFormal: string;
let consecutivo = 0;

const { registrar } = ayudasDeCertificaciones(() => e);
const comoA = () => contextoDe(e, e.usuarioA);

beforeAll(async () => {
  e = await armarEscenario('regularizacionesprueba');
  formaFormal = await sembrarFormaFormal(e);
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

type Regularizacion = typeof regularizaciones.$inferInsert;

/** Una venta de control en la caja con turno (o en la directa), con su número impreso atado al número. */
async function ventaDeControlEn(cambios: Partial<typeof ventas.$inferInsert> = {}) {
  const numero = 1000 + ++consecutivo;
  const [venta] = await insertarVenta(
    e,
    ventaDeControl(e, { numero, numeroImpreso: `CV-${String(numero).padStart(6, '0')}`, ...cambios }),
  );
  return venta!;
}

const ventaEnLaDirecta = () => ventaDeControlEn({ cajaId: e.cajaDirectaId, claseDeCaja: 'directa', turnoId: null });

/** Los valores de una regularización válida con la certificación dada; cada prueba cambia solo lo suyo. */
const regularizacion = (certificacionId: string, cambios: Partial<Regularizacion> = {}): Regularizacion => ({
  empresaId: e.empresaId,
  numero: 1000 + ++consecutivo,
  anioDeNumero: 0,
  cajaId: e.cajaId,
  formaId: formaFormal,
  fecha: HOY,
  total: '100.00',
  certificacionId,
  ...cambios,
});

const guardar = (valores: Regularizacion) =>
  enTransaccionSegura(comoA(), (tx) => tx.insert(regularizaciones).values(valores).returning());

const certificacionNueva = async (origen: 'regularizacion' | 'venta_de_control' | 'venta_formal') =>
  (await registrar({ origen }))[0]!.id;

const cubrir = (regularizacionId: string, ventaId: string, cajaId = e.cajaId) =>
  enTransaccionSegura(comoA(), (tx) =>
    tx
      .insert(regularizacionVentas)
      .values({ empresaId: e.empresaId, regularizacionId, ventaId, cajaId, monto: '100.00' })
      .returning(),
  );

describe('una regularización', () => {
  it('se guarda con su certificación, o con la de una venta de control con DTE externo', async () => {
    const [propia] = await guardar(regularizacion(await certificacionNueva('regularizacion')));
    const [deLaVenta] = await guardar(
      regularizacion(await certificacionNueva('venta_de_control'), { origenDeCertificacion: 'venta_de_control' }),
    );

    expect(propia).toMatchObject({
      estado: 'vigente',
      claseDeForma: 'formal',
      origenDeCertificacion: 'regularizacion',
    });
    expect(deLaVenta).toMatchObject({ origenDeCertificacion: 'venta_de_control' });
  });

  it('no puede tomar la certificación de una venta formal, ni declararla de ese origen', async () => {
    const deVentaFormal = await certificacionNueva('venta_formal');

    const declarandoOtroOrigen = await errorDePostgres(
      guardar(regularizacion(deVentaFormal, { origenDeCertificacion: 'venta_formal' as 'regularizacion' })),
    );
    const diciendoQueEsPropia = await errorDePostgres(guardar(regularizacion(deVentaFormal)));

    expect(declarandoOtroOrigen?.constraint).toBe('regularizaciones_origen_de_certificacion_valido');
    expect(diciendoQueEsPropia?.constraint).toBe('regularizaciones_certificacion_fk');
  });

  it('una certificación no sirve a dos regularizaciones, ni la de otra empresa', async () => {
    const certificacionId = await certificacionNueva('regularizacion');
    await guardar(regularizacion(certificacionId));

    const repetida = await errorDePostgres(guardar(regularizacion(certificacionId)));
    const ajena = await errorDePostgres(guardar(regularizacion(randomUUID())));

    expect(repetida?.constraint).toBe('regularizaciones_certificacion_unica');
    expect(ajena?.constraint).toBe('regularizaciones_certificacion_fk');
  });

  it('exige una forma formal, un total positivo y la anulación completa', async () => {
    const forma = await errorDePostgres(
      guardar(regularizacion(await certificacionNueva('regularizacion'), { formaId: e.formaId })),
    );
    const total = await errorDePostgres(
      guardar(regularizacion(await certificacionNueva('regularizacion'), { total: '0' })),
    );
    const anulada = await errorDePostgres(
      guardar(regularizacion(await certificacionNueva('regularizacion'), { estado: 'anulada' })),
    );

    expect(forma?.constraint).toBe('regularizaciones_forma_fk');
    expect(total?.constraint).toBe('regularizaciones_total_positivo');
    expect(anulada?.constraint).toBe('regularizaciones_anulacion_completa');
  });

  it('el número no se repite en el año de la empresa', async () => {
    const [primera] = await guardar(regularizacion(await certificacionNueva('regularizacion')));

    const repetido = await errorDePostgres(
      guardar(regularizacion(await certificacionNueva('regularizacion'), { numero: primera!.numero })),
    );

    expect(repetido?.constraint).toBe('regularizaciones_numero_unico');
  });
});

describe('las ventas que cubre una regularización', () => {
  const nueva = async () => (await guardar(regularizacion(await certificacionNueva('regularizacion'))))[0]!;

  it('una venta solo está en una regularización vigente, y vuelve a estar libre al soltarla', async () => {
    const venta = await ventaDeControlEn();
    const primera = await nueva();
    const [fila] = await cubrir(primera.id, venta.id);

    const segunda = await nueva();
    const repetida = await errorDePostgres(cubrir(segunda.id, venta.id));
    await enTransaccionSegura(comoA(), (tx) =>
      tx.update(regularizacionVentas).set({ vigente: false }).where(eq(regularizacionVentas.id, fila!.id)),
    );
    const [libre] = await cubrir(segunda.id, venta.id);

    expect(repetida?.constraint).toBe('regularizacion_ventas_venta_vigente_unica');
    expect(libre).toMatchObject({ vigente: true, ventaId: venta.id });
  });

  it('la venta tiene que ser de la misma caja que la regularización', async () => {
    const deLaDirecta = await ventaEnLaDirecta();
    const regularizacionDeCaja = await nueva();

    const error = await errorDePostgres(cubrir(regularizacionDeCaja.id, deLaDirecta.id, e.cajaId));

    expect(error?.constraint).toBe('regularizacion_ventas_venta_fk');
  });

  it('con su caja correcta, la regularización de otra caja la rechaza el disparador', async () => {
    const deLaDirecta = await ventaEnLaDirecta();
    const regularizacionDeCaja = await nueva();

    const error = await errorDePostgres(cubrir(regularizacionDeCaja.id, deLaDirecta.id, e.cajaDirectaId));

    expect(error?.constraint).toBe('regularizacion_ventas_de_su_caja');
  });

  it('el monto es positivo', async () => {
    const venta = await ventaDeControlEn();
    const { id } = await nueva();

    const error = await errorDePostgres(
      enTransaccionSegura(comoA(), (tx) =>
        tx
          .insert(regularizacionVentas)
          .values({ empresaId: e.empresaId, regularizacionId: id, ventaId: venta.id, cajaId: e.cajaId, monto: '0' }),
      ),
    );

    expect(error?.constraint).toBe('regularizacion_ventas_monto_positivo');
  });
});

describe('los privilegios y el alcance', () => {
  it('no se borra, la certificación no se cambia y sí se anula con su motivo', async () => {
    const [fila] = await guardar(regularizacion(await certificacionNueva('regularizacion')));
    const otra = await certificacionNueva('regularizacion');

    const borrar = await errorDePostgres(
      enTransaccionSegura(comoA(), (tx) => tx.delete(regularizaciones).where(eq(regularizaciones.id, fila!.id))),
    );
    const cambiarCertificacion = await errorDePostgres(
      enTransaccionSegura(comoA(), (tx) =>
        tx.update(regularizaciones).set({ certificacionId: otra }).where(eq(regularizaciones.id, fila!.id)),
      ),
    );
    const [anulada] = await enTransaccionSegura(comoA(), (tx) =>
      tx
        .update(regularizaciones)
        .set({
          estado: 'anulada',
          fechaDeAnulacion: HOY,
          anuladoEn: new Date(),
          anuladoPor: e.usuarioA,
          motivoDeAnulacion: 'Error de captura',
        })
        .where(eq(regularizaciones.id, fila!.id))
        .returning(),
    );

    expect(borrar?.code).toBe('42501');
    expect(cambiarCertificacion?.code).toBe('42501');
    expect(anulada).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Error de captura' });
  });

  it('quien no tiene la caja no la ve, y con alcance total sí', async () => {
    const [fila] = await guardar(regularizacion(await certificacionNueva('regularizacion')));
    const ver = (contexto: ReturnType<typeof contextoDe>) =>
      enTransaccionSegura(contexto, (tx) =>
        tx.select().from(regularizaciones).where(eq(regularizaciones.id, fila!.id)),
      );

    expect(await ver(contextoDe(e, e.usuarioB))).toHaveLength(0);
    expect(await ver(contextoDe(e, e.usuarioB, ['cuentas-por-cobrar.cajas']))).toHaveLength(1);
  });
});
