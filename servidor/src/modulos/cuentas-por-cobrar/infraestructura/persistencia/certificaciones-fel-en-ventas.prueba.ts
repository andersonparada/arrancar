/**
 * Prueba de integración contra PostgreSQL: cómo la venta formal usa su certificación FEL (§25.17.5): la llave por origen
 * y medio, el único por certificación y lo que la venta no puede soltar ni cambiar.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { AR002, ayudasDeCertificaciones, sembrarFormaFormal } from './certificaciones-fel.soporte.js';
import { ventas } from './ventas.tablas.js';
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

let e: Escenario;
let formaFormal: string;

const { registrar, delCertificador, siguienteNumero } = ayudasDeCertificaciones(() => e);
const comoA = () => contextoDe(e, e.usuarioA);

beforeAll(async () => {
  e = await armarEscenario('certificacionesventasprueba');
  formaFormal = await sembrarFormaFormal(e);
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

describe('la venta formal y su certificación', () => {
  const formal = (cambios: Partial<typeof ventas.$inferInsert>) =>
    ventaDeControl(e, {
      clase: 'formal',
      formaId: formaFormal,
      numeracionId: null,
      numeroImpreso: null,
      estadoFiscal: 'transcrito',
      numero: siguienteNumero(),
      ...cambios,
    });

  it('una venta formal «transcrita» sin certificación, o «por certificar» con ella, se rechaza', async () => {
    const [cert] = await registrar();

    const sinCert = await errorDePostgres(insertarVenta(e, formal({})));
    const pendienteConCert = await errorDePostgres(
      insertarVenta(e, formal({ estadoFiscal: 'por_certificar', certificacionId: cert!.id })),
    );

    expect(sinCert?.constraint).toBe('ventas_formal_con_certificacion');
    expect(pendienteConCert?.constraint).toBe('ventas_formal_con_certificacion');
  });

  it('una venta transcrita no apunta a la del certificador, y una certificación no sirve a dos ventas', async () => {
    const [delCert] = await delCertificador();
    const [propia] = await registrar();

    const ajena = await errorDePostgres(insertarVenta(e, formal({ certificacionId: delCert!.id })));
    await insertarVenta(e, formal({ certificacionId: propia!.id }));
    const repetida = await errorDePostgres(insertarVenta(e, formal({ certificacionId: propia!.id })));

    expect(ajena?.constraint).toBe('ventas_certificacion_fk');
    expect(repetida?.constraint).toBe('ventas_certificacion_unica');
  });

  it('la venta no suelta ni cambia su certificación ni vuelve a «por certificar», y anularla no toca el DTE', async () => {
    const [primera, segunda] = [(await registrar())[0]!, (await registrar())[0]!];
    const [venta] = await insertarVenta(e, formal({ certificacionId: primera.id }));
    const actualizar = (cambios: Partial<typeof ventas.$inferInsert>) =>
      errorDePostgres(
        enTransaccionSegura(comoA(), (tx) => tx.update(ventas).set(cambios).where(eq(ventas.id, venta!.id))),
      );

    expect((await actualizar({ certificacionId: null }))?.code).toBe(AR002);
    expect((await actualizar({ certificacionId: segunda.id }))?.code).toBe(AR002);
    expect((await actualizar({ estadoFiscal: 'por_certificar', certificacionId: null }))?.code).toBe(AR002);
    expect((await actualizar({ estadoFiscal: 'importado' }))?.code).toBe(AR002);
    expect(
      await actualizar({
        estado: 'anulada',
        anuladoEn: new Date(),
        anuladoPor: e.usuarioA,
        motivoDeAnulacion: 'Error',
        fechaDeAnulacion: HOY,
      }),
    ).toBeUndefined();
    const [despues] = await comoPropietario(
      'select certificacion_id, estado_fiscal from cuentas_por_cobrar.ventas where id = $1',
      [venta!.id],
    );
    expect(despues).toEqual({ certificacion_id: primera.id, estado_fiscal: 'transcrito' });
  });

  it('pasar de certificado a aceptado no cambia la certificación; una venta pendiente sí puede completarse', async () => {
    const [delCert] = await delCertificador();
    const pendiente = await insertarVenta(e, formal({ estadoFiscal: 'por_certificar' }));

    const [certificada] = await enTransaccionSegura(comoA(), (tx) =>
      tx
        .update(ventas)
        .set({ estadoFiscal: 'certificado', certificacionId: delCert!.id })
        .where(eq(ventas.id, pendiente[0]!.id))
        .returning(),
    );
    const [aceptada] = await enTransaccionSegura(comoA(), (tx) =>
      tx.update(ventas).set({ estadoFiscal: 'aceptado' }).where(eq(ventas.id, pendiente[0]!.id)).returning(),
    );

    expect(certificada).toMatchObject({ estadoFiscal: 'certificado', medioDeCertificacion: 'certificador' });
    expect(aceptada).toMatchObject({ estadoFiscal: 'aceptado', certificacionId: delCert!.id });
  });
});
