import { createHash, createHmac } from 'node:crypto';

/** Firma AWS versión 4, la que entienden AWS y los almacenamientos compatibles con S3. */
export interface CredencialS3 {
  id: string;
  secreta: string;
  region: string;
}

export interface PeticionPorFirmar {
  metodo: string;
  url: URL;
  cabeceras: Record<string, string>;
  cuerpo: Buffer;
  fecha: Date;
}

const sha256 = (datos: string | Buffer): string => createHash('sha256').update(datos).digest('hex');
const hmac = (llave: Buffer | string, texto: string): Buffer => createHmac('sha256', llave).update(texto).digest();

/** La codificación que pide S3: todo salvo letras, dígitos y `-._~`. */
export const codificar = (texto: string): string =>
  encodeURIComponent(texto).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export function consultaDe(parametros: Record<string, string>): string {
  return Object.keys(parametros)
    .sort()
    .map((nombre) => `${codificar(nombre)}=${codificar(parametros[nombre]!)}`)
    .join('&');
}

function peticionCanonica(peticion: PeticionPorFirmar, cabeceras: Record<string, string>): [string, string] {
  const nombres = Object.keys(cabeceras).sort();
  const firmadas = nombres.join(';');
  const lineas = nombres.map((nombre) => `${nombre}:${cabeceras[nombre]!.trim()}\n`).join('');
  const { metodo, url } = peticion;
  const huella = cabeceras['x-amz-content-sha256']!;
  return [[metodo, url.pathname, url.search.slice(1), lineas, firmadas, huella].join('\n'), firmadas];
}

/** Las cabeceras de la petición con su autorización. Las de entrada van con el nombre en minúsculas. */
export function firmar(peticion: PeticionPorFirmar, credencial: CredencialS3): Record<string, string> {
  const momento = peticion.fecha.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const dia = momento.slice(0, 8);
  const propias = { 'x-amz-content-sha256': sha256(peticion.cuerpo), 'x-amz-date': momento };
  const todas = { ...peticion.cabeceras, ...propias, host: peticion.url.host };
  const [canonica, firmadas] = peticionCanonica(peticion, todas);
  const alcance = `${dia}/${credencial.region}/s3/aws4_request`;
  const paraFirmar = ['AWS4-HMAC-SHA256', momento, alcance, sha256(canonica)].join('\n');
  const llave = [dia, credencial.region, 's3', 'aws4_request'].reduce<Buffer | string>(
    hmac,
    `AWS4${credencial.secreta}`,
  );
  const firma = hmac(llave, paraFirmar).toString('hex');
  const autorizacion = `AWS4-HMAC-SHA256 Credential=${credencial.id}/${alcance},SignedHeaders=${firmadas},Signature=${firma}`;
  return { ...peticion.cabeceras, ...propias, authorization: autorizacion };
}
