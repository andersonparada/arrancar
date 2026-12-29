import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { comoPropietario, contextoDe, crearLocalidad, HOY, type Escenario } from './escenario.soporte.js';

type Certificacion = typeof certificacionesFel.$inferInsert;

/** El código de error con que los disparadores de las certificaciones rechazan lo que no se puede cambiar. */
export const AR002 = 'AR002';

/** Pone a la empresa su NIT y crea una forma formal («transcrito»), que las ventas formales necesitan. */
export async function sembrarFormaFormal(escenario: Escenario): Promise<string> {
  await comoPropietario('update core.empresas set nit = $2 where id = $1', [escenario.empresaId, '12345679']);
  const localidadId = await crearLocalidad(escenario);
  const [forma] = await enTransaccionSegura(contextoDe(escenario, escenario.usuarioA), (tx) =>
    tx
      .insert(formasDeVenta)
      .values({
        empresaId: escenario.empresaId,
        nombre: 'Factura',
        plantilla: 'ticket_80',
        modoFel: 'transcrito',
        tipoDte: 'FACT',
        localidadId,
      })
      .returning({ id: formasDeVenta.id }),
  );
  return forma!.id;
}

async function conexionDelCertificador({ empresaId }: Escenario): Promise<string> {
  await comoPropietario(
    'insert into facturacion_fel.datos_del_emisor (empresa_id) values ($1) on conflict do nothing',
    [empresaId],
  );
  const [conexion] = await comoPropietario<{ id: string }>(
    `insert into facturacion_fel.conexiones (empresa_id, nombre, certificador, uso, es_de_practica, estado, nit_del_emisor)
     values ($1, $2, 'infile', 'operacion', false, 'activa', '12345679') returning id`,
    [empresaId, `Certificador ${randomUUID()}`],
  );
  return conexion!.id;
}

/** Una solicitud de emisión ya certificada con la autorización y la captura de la certificación. */
async function solicitudCertificada(escenario: Escenario, fila: Certificacion): Promise<string> {
  const id = randomUUID();
  const [xml] = await comoPropietario<{ id: string }>(
    `insert into core.archivos (empresa_id, ruta_original, clase, tipo_mime, tamano_bytes, recurso_dueno, subido_por)
     values ($1, $2, 'documento', 'application/pdf', 10, 'cuentas-por-cobrar.ventas', $3) returning id`,
    [escenario.empresaId, `ruta-${id}`, escenario.usuarioA],
  );
  await comoPropietario(
    `insert into facturacion_fel.solicitudes
       (id, empresa_id, cuenta_id, conexion_id, operacion, recurso_dueno, documento_dueno_id, tipo_dte,
        version_del_catalogo, huella_del_documento, emitido_en, solicitada_por, estado, autorizacion, serie, numero,
        certificado_en, nombre_del_certificador, xml_archivo_id, captura)
     select $1, $2, cuenta_id, $3, 'emitir', 'cuentas-por-cobrar.ventas', $4, 'FACT', '1', 'x', now(), $5, 'certificada',
        $6, 'ABCD1234', '1', now(), 'Certificador', $7, $8 from core.empresas where id = $2`,
    [
      ...[id, escenario.empresaId, await conexionDelCertificador(escenario), randomUUID(), escenario.usuarioA],
      ...[fila.autorizacion, xml!.id, fila.captura ?? 'automatica'],
    ],
  );
  return id;
}

/** Ayudas para registrar y cambiar certificaciones en el escenario de la prueba. */
export function ayudasDeCertificaciones(escenario: () => Escenario) {
  let contador = 100;
  const siguienteNumero = () => ++contador;

  const certificacion = (cambios: Partial<Certificacion> = {}): Certificacion => ({
    empresaId: escenario().empresaId,
    origen: 'venta_formal',
    medio: 'transcripcion',
    autorizacion: randomUUID(),
    tipoDte: 'FACT',
    serie: 'ABCD1234',
    numero: String(siguienteNumero()),
    fechaDeEmision: HOY,
    nitDelEmisor: '1234567-9',
    verificacion: 'sin_verificar',
    ...cambios,
  });

  /** La del certificador sale de una solicitud certificada: se crea la suya, como la dejaría el motor. */
  const registrar = async (cambios: Partial<Certificacion> = {}, usuarioId = escenario().usuarioA) => {
    const fila = certificacion(cambios);
    if (fila.medio === 'certificador') fila.solicitudId ??= await solicitudCertificada(escenario(), fila);
    return enTransaccionSegura(contextoDe(escenario(), usuarioId), (tx) =>
      tx.insert(certificacionesFel).values(fila).returning(),
    );
  };

  const cambiar = (id: string, cambios: Partial<Certificacion>, usuarioId = escenario().usuarioA) =>
    enTransaccionSegura(contextoDe(escenario(), usuarioId), (tx) =>
      tx.update(certificacionesFel).set(cambios).where(eq(certificacionesFel.id, id)).returning(),
    );

  const archivoNuevo = async (): Promise<string> =>
    (
      await comoPropietario<{ id: string }>(
        `insert into core.archivos (empresa_id, ruta_original, clase, tipo_mime, tamano_bytes, recurso_dueno, subido_por)
         values ($1, $2, 'documento', 'application/pdf', 10, 'cuentas-por-cobrar.certificaciones-fel', $3) returning id`,
        [escenario().empresaId, `ruta-${randomUUID()}`, escenario().usuarioA],
      )
    )[0]!.id;

  /** Una certificación del certificador, que nace verificada y lleva su XML. */
  const delCertificador = async () => {
    const certificadoEn = new Date(`${HOY}T15:00:00Z`);
    return registrar({
      medio: 'certificador',
      emitidoEn: certificadoEn,
      certificadoEn,
      verificadoEn: certificadoEn,
      verificacion: 'verificado',
      nitDelCertificador: '7654321',
      codigoDeEstablecimiento: 1,
      xmlArchivoId: await archivoNuevo(),
    });
  };

  return { registrar, cambiar, archivoNuevo, delCertificador, siguienteNumero };
}
