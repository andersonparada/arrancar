// Recorrido de una instalación por su API, como lo haría una persona: soporte entra y da de alta una cuenta, su dueño
// entra, sube un PDF y lo abre. Lo usa infra/pruebas/probar-instalacion.sh; solo sirve contra una instalación de prueba.
//   node recorrido.mjs crear|comprobar <archivo de estado>
//   node recorrido.mjs respaldo al-dia|con-aviso   (lo que la aplicación le dice a soporte)
// Variables: URL (https://localhost:8443), SOPORTE_USUARIO, SOPORTE_CONTRASENA.
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const URL_BASE = process.env.URL ?? 'https://localhost:8443';
if (!['localhost', '127.0.0.1'].includes(new URL(URL_BASE).hostname)) {
  throw new Error('El recorrido crea datos de prueba: solo corre contra localhost.');
}
// El certificado de una instalación local lo firma la propia Caddy.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

let galleta = '';

async function pedir(metodo, ruta, { json, formulario, esperado = [200, 201, 204] } = {}) {
  const cabeceras = { origin: URL_BASE, cookie: galleta };
  if (json) cabeceras['content-type'] = 'application/json';
  const respuesta = await fetch(`${URL_BASE}/api${ruta}`, {
    method: metodo,
    headers: cabeceras,
    body: json ? JSON.stringify(json) : formulario,
  });
  const nueva = respuesta.headers.getSetCookie()[0];
  if (nueva) galleta = nueva.split(';')[0];
  if (!esperado.includes(respuesta.status)) {
    throw new Error(`${metodo} ${ruta}: ${respuesta.status} ${await respuesta.text()}`);
  }
  console.log(`  ${respuesta.status} ${metodo} ${ruta}`);
  if (respuesta.headers.get('content-type')?.startsWith('application/pdf')) {
    return Buffer.from(await respuesta.arrayBuffer());
  }
  return respuesta.status === 204 ? null : respuesta.json();
}

const entrar = (usuario, contrasena) =>
  pedir('POST', '/autenticacion/iniciar-sesion', { json: { usuario, contrasena } });

/** Un PDF de una página, con su tabla de referencias correcta. */
function pdfMinimo() {
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>',
  ];
  let texto = '%PDF-1.4\n';
  const posiciones = objetos.map((objeto, indice) => {
    const posicion = texto.length;
    texto += `${indice + 1} 0 obj\n${objeto}\nendobj\n`;
    return String(posicion).padStart(10, '0');
  });
  const inicio = texto.length;
  texto += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  texto += posiciones.map((posicion) => `${posicion} 00000 n \n`).join('');
  texto += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicio}\n%%EOF\n`;
  return Buffer.from(texto, 'latin1');
}

async function darDeAlta() {
  await entrar(process.env.SOPORTE_USUARIO, process.env.SOPORTE_CONTRASENA);
  const contrasena = randomBytes(12).toString('hex');
  // Los nombres de usuario solo llevan letras y son únicos en el servidor.
  const usuario = `prueba${[...randomBytes(8)].map((byte) => String.fromCharCode(97 + (byte % 26))).join('')}`;
  await pedir('POST', '/plataforma/cuentas', {
    json: {
      nombreCuenta: 'Cuenta de prueba',
      empresa: { nombre: 'Finca de prueba', nit: null },
      propietario: { nombres: 'Dueño', apellidos: 'De Prueba', usuario, contrasena },
      modulos: [],
      propietarioEsElDueno: false,
    },
  });
  await pedir('POST', '/autenticacion/cerrar-sesion');
  return { usuario, temporal: contrasena };
}

async function entrarAlaEmpresa(usuario, contrasena) {
  await entrar(usuario, contrasena);
  const sesion = await pedir('GET', '/sesion');
  await pedir('PUT', '/sesion/empresa-activa', { json: { empresaId: sesion.empresasDisponibles[0].id } });
}

async function subirPdf() {
  const inmueble = await pedir('POST', '/empresas/inmuebles', {
    json: {
      nombre: 'Finca La Prueba',
      situacionRegistral: 'posesorio',
      titularidad: 'propia',
      documentoPosesorio: 'Acta de prueba',
    },
  });
  const formulario = new FormData();
  formulario.append('archivo', new Blob([pdfMinimo()], { type: 'application/pdf' }), 'escritura.pdf');
  const ruta = `/empresas/inmuebles/${inmueble.id}/escritura`;
  await pedir('POST', ruta, { formulario });
  return ruta;
}

async function crear(archivo) {
  const { usuario, temporal } = await darDeAlta();
  await entrarAlaEmpresa(usuario, temporal);
  const contrasena = randomBytes(12).toString('hex');
  await pedir('PUT', '/sesion/contrasena', { json: { contrasena, contrasenaActual: temporal } });
  await entrarAlaEmpresa(usuario, contrasena);
  const ruta = await subirPdf();
  const pdf = await pedir('GET', ruta);
  writeFileSync(archivo, JSON.stringify({ usuario, contrasena, ruta, pdf: pdf.toString('base64') }), { mode: 0o600 });
}

async function comprobar(archivo) {
  const { usuario, contrasena, ruta, pdf } = JSON.parse(readFileSync(archivo, 'utf8'));
  await entrarAlaEmpresa(usuario, contrasena);
  const abierto = await pedir('GET', ruta);
  if (abierto.toString('base64') !== pdf) throw new Error('El PDF abierto no es el que se subió.');
  await entrar(process.env.SOPORTE_USUARIO, process.env.SOPORTE_CONTRASENA);
}

async function respaldo(esperado) {
  await entrar(process.env.SOPORTE_USUARIO, process.env.SOPORTE_CONTRASENA);
  const estado = await pedir('GET', '/plataforma/respaldo');
  if (!estado.vigilado || !estado.legible || estado.alDia !== (esperado === 'al-dia')) {
    throw new Error(`Se esperaba el respaldo «${esperado}» y la aplicación dice ${JSON.stringify(estado)}`);
  }
}

const [accion, archivo] = process.argv.slice(2);
await { crear, comprobar, respaldo }[accion](archivo);
console.log(`Recorrido «${accion}»: bien.`);
