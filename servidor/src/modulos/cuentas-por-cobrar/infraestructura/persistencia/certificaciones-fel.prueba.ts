/**
 * Prueba de integración contra PostgreSQL: las certificaciones FEL (§25.17) y sus disparadores. Cada regla se prueba
 * con la aplicación (la base rechaza lo que el permiso por columna no distingue) y con SQL directo.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { eq } from 'drizzle-orm';
import { AR002, ayudasDeCertificaciones, sembrarFormaFormal } from './certificaciones-fel.soporte.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  errorDePostgres,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;

const { registrar, cambiar, archivoNuevo, delCertificador } = ayudasDeCertificaciones(() => e);

beforeAll(async () => {
  e = await armarEscenario('certificacionesprueba');
  await sembrarFormaFormal(e);
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

describe('al registrar una certificación', () => {
  it('una transcripción nace sin verificar, escrita por quien la registra', async () => {
    const [fila] = await registrar();

    expect(fila).toMatchObject({
      verificacion: 'sin_verificar',
      escritaPor: e.usuarioA,
      estadoSat: 'vigente',
      verificadoPor: null,
    });
  });

  it.each([
    [
      'nace verificada con el usuario de un compañero',
      () => ({ verificacion: 'verificado' as const, verificadoPor: e.usuarioB, verificadoEn: new Date() }),
    ],
    ['la firma otro usuario como escritor', () => ({ escritaPor: e.usuarioB })],
    ['lleva el NIT de otro emisor', () => ({ nitDelEmisor: '7654321' })],
    ['nace anulada en la SAT', () => ({ estadoSat: 'anulado' as const })],
  ])('rechaza la que %s', async (_caso, cambios) => {
    expect((await errorDePostgres(registrar(cambios())))?.code).toBe(AR002);
  });

  it('con SQL directo y sin usuario en la transacción falla cerrada', async () => {
    const error = await errorDePostgres(
      comoPropietario(
        `insert into cuentas_por_cobrar.certificaciones_fel
           (empresa_id, origen, medio, autorizacion, tipo_dte, serie, numero, fecha_de_emision, nit_del_emisor, verificacion, escrita_por)
         values ($1, 'venta_formal', 'transcripcion', $2, 'FACT', 'ABCD1234', '999', $3, '12345679', 'sin_verificar', $4)`,
        [e.empresaId, randomUUID(), HOY, e.usuarioA],
      ),
    );

    expect(error?.code).toBe(AR002);
  });

  it('no repite la autorización ni la identidad del DTE en la empresa', async () => {
    const [primera] = await registrar();

    const autorizacion = await errorDePostgres(registrar({ autorizacion: primera!.autorizacion, numero: '5001' }));
    const identidad = await errorDePostgres(registrar({ serie: primera!.serie, numero: primera!.numero }));

    expect(autorizacion?.constraint).toBe('certificaciones_fel_autorizacion_unica');
    expect(identidad?.constraint).toBe('certificaciones_fel_identidad_unica');
  });

  it('el DTE de una venta de control solo se transcribe, y la fecha es la de Guatemala', async () => {
    const delCertificadorEnControl = await errorDePostgres(
      registrar({ origen: 'venta_de_control', medio: 'certificador', verificacion: 'verificado' }),
    );
    const tarde = await errorDePostgres(registrar({ emitidoEn: new Date(`${HOY}T03:00:00Z`) }));

    expect(delCertificadorEnControl?.constraint).toBe('certificaciones_fel_control_solo_transcrito');
    expect(tarde?.constraint).toBe('certificaciones_fel_fecha_de_guatemala');
  });

  it('la del certificador exige su XML y nace verificada', async () => {
    const certificadoEn = new Date(`${HOY}T15:00:00Z`);
    const sinXml = registrar({
      medio: 'certificador',
      emitidoEn: certificadoEn,
      certificadoEn,
      verificadoEn: certificadoEn,
      verificacion: 'verificado',
      nitDelCertificador: '7654321',
      codigoDeEstablecimiento: 1,
    });

    expect((await errorDePostgres(sinXml))?.constraint).toBe('certificaciones_fel_datos_del_certificador');
    const [fila] = await delCertificador();
    expect(fila).toMatchObject({ verificacion: 'verificado', verificadoPor: null });
  });

  it('un archivo no sirve a dos filas ni a dos papeles de la misma', async () => {
    const archivo = await archivoNuevo();
    await registrar({ pdfArchivoId: archivo });

    const enOtraFila = await errorDePostgres(registrar({ pdfArchivoId: archivo }));
    const enDosPapeles = await errorDePostgres(registrar({ pdfArchivoId: archivo, xmlArchivoId: archivo }));

    expect(enOtraFila?.constraint).toBe('certificaciones_fel_pdf_unico');
    expect(enDosPapeles?.constraint).toBe('certificaciones_fel_pdf_y_xml_distintos');
  });
});

describe('corregir y verificar', () => {
  it('una transcripción sin verificar se corrige y vuelve a verificarse, aunque la sentencia diga otra cosa', async () => {
    const [fila] = await registrar();

    const [corregida] = await cambiar(fila!.id, { serie: 'ZZZZ0001', verificacion: 'verificado' }, e.usuarioB);

    expect(corregida).toMatchObject({
      serie: 'ZZZZ0001',
      verificacion: 'sin_verificar',
      escritaPor: e.usuarioB,
      verificadoPor: null,
    });
  });

  it('quien la escribió no la verifica; otra persona sí, y queda registrada', async () => {
    const [fila] = await registrar();

    const propia = await errorDePostgres(cambiar(fila!.id, { verificacion: 'verificado' }, e.usuarioA));
    const [verificada] = await cambiar(fila!.id, { verificacion: 'verificado' }, e.usuarioB);

    expect(propia?.constraint).toBe('certificaciones_fel_verifica_otro');
    expect(verificada).toMatchObject({ verificacion: 'verificado', verificadoPor: e.usuarioB });
    expect(verificada!.verificadoEn).toBeInstanceOf(Date);
  });

  it('una verificada no se corrige ni vuelve atrás, y «con diferencias» dice qué difiere', async () => {
    const [fila] = await registrar();
    await cambiar(fila!.id, { verificacion: 'verificado' }, e.usuarioB);

    const corregir = await errorDePostgres(cambiar(fila!.id, { numero: '88888' }));
    const retroceder = await errorDePostgres(cambiar(fila!.id, { verificacion: 'sin_verificar' }));
    const [otra] = await registrar();
    const sinCampos = await errorDePostgres(cambiar(otra!.id, { verificacion: 'con_diferencias' }, e.usuarioB));
    const [conCampos] = await cambiar(
      otra!.id,
      { verificacion: 'con_diferencias', camposConDiferencias: ['total'] },
      e.usuarioB,
    );

    expect(corregir?.code).toBe(AR002);
    expect(retroceder?.code).toBe(AR002);
    expect(sinCampos?.constraint).toBe('certificaciones_fel_diferencias_coherentes');
    expect(conCampos).toMatchObject({ verificacion: 'con_diferencias', camposConDiferencias: ['total'] });
  });

  it('la del certificador no se corrige, y solo el cruce la lleva a «con diferencias»', async () => {
    const [fila] = await delCertificador();

    const corregir = await errorDePostgres(cambiar(fila!.id, { serie: 'ZZZZ0002' }));
    const [cruzada] = await cambiar(
      fila!.id,
      { verificacion: 'con_diferencias', camposConDiferencias: ['numero'] },
      e.usuarioB,
    );

    expect(corregir?.code).toBe(AR002);
    expect(cruzada).toMatchObject({ verificacion: 'con_diferencias', verificadoPor: e.usuarioB });
  });

  it('lo que nunca cambia no cambia, y el PDF solo se agrega una vez', async () => {
    const [fila] = await registrar();
    await cambiar(fila!.id, { verificacion: 'verificado' }, e.usuarioB);
    const primero = await archivoNuevo();

    const [conPdf] = await cambiar(fila!.id, { pdfArchivoId: primero });
    const otroPdf = await errorDePostgres(cambiar(fila!.id, { pdfArchivoId: await archivoNuevo() }));
    const origen = await errorDePostgres(
      comoPropietario('update cuentas_por_cobrar.certificaciones_fel set origen = $2 where id = $1', [
        fila!.id,
        'regularizacion',
      ]),
    );

    expect(conPdf).toMatchObject({ pdfArchivoId: primero, verificacion: 'verificado' });
    expect(otroPdf?.code).toBe(AR002);
    expect(origen?.code).toBe(AR002);
  });
});

describe('anulación en la SAT', () => {
  it('se anota en la misma fila, con la fecha de Guatemala, y no se reescribe', async () => {
    const [fila] = await registrar();
    const anulacion = {
      estadoSat: 'anulado' as const,
      anuladoEnLaSatEn: new Date(`${HOY}T03:30:00Z`),
      motivoDeAnulacionSat: 'Error en el receptor',
      medioDeAnulacion: 'transcripcion' as const,
    };

    const incompleta = await errorDePostgres(cambiar(fila!.id, { estadoSat: 'anulado' }));
    const [anulada] = await cambiar(fila!.id, anulacion);
    const reescribir = await errorDePostgres(cambiar(fila!.id, { motivoDeAnulacionSat: 'Otro motivo' }));
    const borrar = await errorDePostgres(
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.delete(certificacionesFel).where(eq(certificacionesFel.id, fila!.id)),
      ),
    );

    expect(incompleta?.constraint).toBe('certificaciones_fel_anulacion_completa');
    expect(anulada).toMatchObject({ estadoSat: 'anulado', anulacionRegistradaPor: e.usuarioA });
    expect(String(anulada!.fechaDeAnulacionSat)).toContain('2026-11-19');
    expect(reescribir?.code).toBe(AR002);
    expect(borrar?.code).toBe('42501');
  });
});
