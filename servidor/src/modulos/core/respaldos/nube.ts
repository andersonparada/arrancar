/**
 * El servicio `nube` de `infra/docker-compose.yml`: sube lo que `respaldo` ya cifró. No usa la base ni la
 * configuración de la aplicación, y no ve nada sin cifrar.
 *   node dist/modulos/core/respaldos/nube.js                  (servicio)
 *   node dist/modulos/core/respaldos/nube.js una-vez          (subir ahora lo pendiente)
 *   node dist/modulos/core/respaldos/nube.js comprobar        (qué deja hacer la credencial)
 *   node dist/modulos/core/respaldos/nube.js listar           (con una credencial que lea)
 *   node dist/modulos/core/respaldos/nube.js bajar <copia>    (con una credencial que lea)
 */
import { setTimeout as esperar } from 'node:timers/promises';
import { ComprobarCredencial } from './aplicacion/casos-uso/comprobar-credencial.js';
import { DescargarCopia } from './aplicacion/casos-uso/descargar-copia.js';
import { SubirCopia } from './aplicacion/casos-uso/subir-copia.js';
import { SubirCopiasPendientes } from './aplicacion/casos-uso/subir-copias-pendientes.js';
import { motivoDe } from './dominio/fallo-de-subida.js';
import { ajustesDeLaNube, type AjustesDeLaNube } from './infraestructura/ajustes-de-la-nube.js';
import { DescargasEnCarpeta } from './infraestructura/descargas-en-carpeta.js';
import { OrigenEnCarpeta } from './infraestructura/origen-en-carpeta.js';
import { RegistroEnCarpeta } from './infraestructura/registro-en-carpeta.js';
import { AlmacenS3 } from './infraestructura/s3/almacen-s3.js';
import { ClienteS3 } from './infraestructura/s3/cliente-s3.js';

const MILISEGUNDOS_ENTRE_INTENTOS = 10 * 60_000;
const ORIGEN = process.env.RESPALDO_NUBE_ORIGEN ?? '/externo';
const CARPETA = process.env.RESPALDO_NUBE_CARPETA ?? '/nube';

const avisar = (mensaje: string): void => console.log(`${new Date().toISOString()} ${mensaje}`);

async function subidaDe({ destino, prefijo, horasPermitidas }: AjustesDeLaNube): Promise<SubirCopiasPendientes> {
  const origen = new OrigenEnCarpeta(ORIGEN);
  const registro = new RegistroEnCarpeta(CARPETA);
  await registro.prepararPara([destino.url, destino.bucket, prefijo].join(' '));
  const almacen = new AlmacenS3(new ClienteS3(destino));
  const subirCopia = new SubirCopia({ origen, almacen, registro, prefijo, avisar });
  return new SubirCopiasPendientes({
    origen,
    registro,
    subirCopia,
    horasPermitidas,
    ahora: () => new Date(),
    avisar,
  });
}

/** Con la configuración mal escrita, la aplicación también debe enterarse. */
async function anotarMalaConfiguracion(error: unknown): Promise<void> {
  const registro = new RegistroEnCarpeta(CARPETA);
  await registro.publicarEstado({
    horasPermitidas: 26,
    ultimaCopiaSubida: (await registro.leerEstado())?.ultimaCopiaSubida ?? null,
    error: { en: new Date(), motivo: motivoDe(error) },
  });
}

async function servir(): Promise<never> {
  if (!process.env.RESPALDO_NUBE_URL) {
    avisar('Sin copia en la nube (RESPALDO_NUBE_URL vacía): no hay nada que hacer.');
    for (;;) await esperar(24 * 3_600_000);
  }
  let subida: SubirCopiasPendientes;
  try {
    subida = await subidaDe(ajustesDeLaNube(process.env));
  } catch (error) {
    await anotarMalaConfiguracion(error);
    throw error;
  }
  for (;;) {
    await subida.ejecutar();
    await esperar(MILISEGUNDOS_ENTRE_INTENTOS);
  }
}

async function recuperar(orden: string, copia: string | undefined): Promise<void> {
  const { destino, prefijo } = ajustesDeLaNube(process.env, 'lee');
  const almacen = new AlmacenS3(new ClienteS3(destino));
  const carpeta = new DescargasEnCarpeta(`${ORIGEN}/recuperado`);
  const descarga = new DescargarCopia({ almacen, carpeta, prefijo });
  if (orden === 'listar') {
    for (const { clave, bytes } of await descarga.listar()) console.log(`${bytes}\t${clave}`);
    return;
  }
  if (!copia) throw new Error('Diga qué copia bajar, como la escribe «listar».');
  for (const ruta of await descarga.ejecutar(copia)) avisar(`Descargado: ${ruta}`);
}

async function comprobar(): Promise<void> {
  const { destino, prefijo } = ajustesDeLaNube(process.env);
  const almacen = new AlmacenS3(new ClienteS3(destino));
  const puede = await new ComprobarCredencial({ almacen, prefijo }).ejecutar();
  for (const [accion, permitido] of Object.entries(puede)) console.log(`${accion}: ${permitido ? 'sí' : 'no'}`);
  if (!puede.agregar) throw new Error('La credencial no puede agregar: nada subiría.');
  if (puede.leer || puede.borrar || puede.listar) {
    console.log('AVISO: la credencial puede más que agregar; vea «Proteger la copia» en docs/INSTALACION.md.');
  }
}

async function principal([orden = 'servicio', copia]: string[]): Promise<void> {
  if (orden === 'servicio') await servir();
  else if (orden === 'comprobar') await comprobar();
  else if (orden === 'listar' || orden === 'bajar') await recuperar(orden, copia);
  else if (orden === 'una-vez') {
    const subida = await subidaDe(ajustesDeLaNube(process.env));
    if (!(await subida.ejecutar())) process.exitCode = 1;
  } else throw new Error(`Orden desconocida: ${orden}`);
}

try {
  await principal(process.argv.slice(2));
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
