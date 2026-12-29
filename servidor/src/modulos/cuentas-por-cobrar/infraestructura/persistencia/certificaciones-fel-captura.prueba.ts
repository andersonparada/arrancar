/** Prueba de integración: la captura manual y el rechazo de la SAT en las certificaciones (Factura electrónica C2). */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { AR002, ayudasDeCertificaciones, sembrarFormaFormal } from './certificaciones-fel.soporte.js';
import { armarEscenario, errorDePostgres, HOY, limpiarEscenario, type Escenario } from './escenario.soporte.js';

let e: Escenario;

const { registrar, cambiar, archivoNuevo, delCertificador } = ayudasDeCertificaciones(() => e);

/** Lo que el certificador no respondió y una persona completó subiendo el XML. */
const manual = async () => {
  const certificadoEn = new Date(`${HOY}T15:00:00Z`);
  return registrar({
    medio: 'certificador',
    captura: 'manual',
    autorizacion: randomUUID(),
    emitidoEn: certificadoEn,
    certificadoEn,
    nitDelCertificador: '7654321',
    codigoDeEstablecimiento: 1,
    xmlArchivoId: await archivoNuevo(),
  });
};

beforeAll(async () => {
  e = await armarEscenario('certificacionescaptura');
  await sembrarFormaFormal(e);
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

describe('la captura manual', () => {
  it('nace sin verificar, la verifica otra persona y sus datos no se corrigen', async () => {
    const [fila] = await manual();

    const corregida = await errorDePostgres(cambiar(fila!.id, { numero: '1' }, e.usuarioB));
    const [verificada] = await cambiar(fila!.id, { verificacion: 'verificado' }, e.usuarioB);

    expect(fila).toMatchObject({ verificacion: 'sin_verificar', captura: 'manual' });
    expect(corregida?.code).toBe(AR002);
    expect(verificada).toMatchObject({ verificacion: 'verificado', verificadoPor: e.usuarioB });
  });

  it('la que salió distinta ante la SAT se vuelve a cotejar, y la firma quien no la escribió', async () => {
    const [fila] = await manual();
    await cambiar(fila!.id, { verificacion: 'con_diferencias', camposConDiferencias: ['total'] }, e.usuarioB);

    const porQuienLaEscribio = await errorDePostgres(cambiar(fila!.id, { verificacion: 'verificado' }));
    const [verificada] = await cambiar(
      fila!.id,
      { verificacion: 'verificado', camposConDiferencias: null },
      e.usuarioB,
    );

    expect(porQuienLaEscribio).not.toBeNull();
    expect(verificada).toMatchObject({ verificacion: 'verificado', verificadoPor: e.usuarioB });
  });

  it('la del certificador no se certifica sin su solicitud', async () => {
    const error = await errorDePostgres(
      registrar({ medio: 'certificador', captura: 'manual', solicitudId: randomUUID() }),
    );

    expect(error?.code).toBe(AR002);
  });

  it('solo existe con el certificador', async () => {
    const error = await errorDePostgres(registrar({ captura: 'manual' }));

    expect(error?.constraint).toBe('certificaciones_fel_manual_del_certificador');
  });
});

describe('ante la SAT', () => {
  it('lo vigente puede quedar rechazado, y lo rechazado no vuelve', async () => {
    const [fila] = await delCertificador();

    const [rechazada] = await cambiar(fila!.id, { estadoSat: 'rechazado' });
    const vuelta = await errorDePostgres(cambiar(fila!.id, { estadoSat: 'vigente' }));

    expect(rechazada).toMatchObject({ estadoSat: 'rechazado', anulacionRegistradaPor: null });
    expect(vuelta?.code).toBe(AR002);
  });

  it('una nota de débito solo sale de una nota de venta', async () => {
    const error = await errorDePostgres(registrar({ tipoDte: 'NDEB' }));

    expect(error?.constraint).toBe('certificaciones_fel_nota_segun_origen');
  });
});
