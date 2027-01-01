import type { FastifyInstance } from 'fastify';

export type AplicacionDeDemo = Pick<FastifyInstance, 'inject'>;
type Metodo = 'GET' | 'POST' | 'PUT';

interface Respuesta {
  statusCode: number;
  body: string;
  headers: Record<string, unknown>;
  cookies: { name: string; value: string }[];
}

interface ErrorDeApi {
  error?: { codigo?: string; mensaje?: string; detalles?: { campo?: string; mensaje?: string }[] };
}

interface SesionDeDemo {
  empresa: { id: string } | null;
  empresasDisponibles: { id: string }[];
}

const COOKIE_DE_SESION = 'arrancar_sesion';
const DEMASIADAS = 429;
const INTENTOS = 10;
const ESPERA_POR_OMISION_EN_SEGUNDOS = 60;

/** La primera respuesta inesperada detiene la carga. No lleva contraseñas, cookies ni el cuerpo enviado. */
export class FalloDeDemo extends Error {}

function fallo(ruta: string, { statusCode, body }: Respuesta): FalloDeDemo {
  const { error } = (body.startsWith('{') ? JSON.parse(body) : {}) as ErrorDeApi;
  const detalles = Array.isArray(error?.detalles) ? error.detalles : [];
  const campos = detalles.map((detalle) => `${detalle.campo}: ${detalle.mensaje}`).join('; ');
  const causa = [error?.codigo, error?.mensaje, campos].filter(Boolean).join(' · ');
  return new FalloDeDemo(`${ruta} respondió ${statusCode}. ${causa}`);
}

const TIPO_DE_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const tipoDe = (nombre: string): string => (nombre.endsWith('.pdf') ? 'application/pdf' : TIPO_DE_EXCEL);
const LIMITE = 'arrancar-demo-formulario';

/** Un formulario con un solo archivo, ya armado. */
class Formulario {
  readonly tipo = `multipart/form-data; boundary=${LIMITE}`;

  constructor(readonly bytes: Buffer) {}
}

function comoFormulario(archivo: Buffer, nombre: string): Formulario {
  const cabecera =
    `--${LIMITE}\r\nContent-Disposition: form-data; name="archivo"; filename="${nombre}"\r\n` +
    `Content-Type: ${tipoDe(nombre)}\r\n\r\n`;
  return new Formulario(Buffer.concat([Buffer.from(cabecera), archivo, Buffer.from(`\r\n--${LIMITE}--\r\n`)]));
}

const esperarMs = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

/** Navegador de la demo: guarda la cookie y habla con la aplicación por las mismas rutas que la pantalla. */
export class ClienteDeDemo {
  private cookie: string | null = null;

  constructor(
    private readonly app: AplicacionDeDemo,
    private readonly esperar: (ms: number) => Promise<void> = esperarMs,
  ) {}

  async iniciarSesion(usuario: string, contrasena: string): Promise<void> {
    await this.post('/api/autenticacion/iniciar-sesion', { usuario, contrasena });
  }

  /** Lo que hace la pantalla del cambio obligatorio: quien tiene varias empresas y ninguna activa usa la primera. */
  async entrarEnUnaEmpresa(): Promise<void> {
    const sesion = await this.get<SesionDeDemo>('/api/sesion');
    const [primera] = sesion?.empresasDisponibles ?? [];
    if (!sesion?.empresa && primera) await this.put('/api/sesion/empresa-activa', { empresaId: primera.id });
  }

  get<Cuerpo>(url: string): Promise<Cuerpo> {
    return this.enviar<Cuerpo>('GET', url);
  }

  post<Cuerpo>(url: string, cuerpo?: object): Promise<Cuerpo> {
    return this.enviar<Cuerpo>('POST', url, cuerpo);
  }

  put<Cuerpo>(url: string, cuerpo?: object): Promise<Cuerpo> {
    return this.enviar<Cuerpo>('PUT', url, cuerpo);
  }

  /** Sube un libro de Excel o un PDF como lo hace la pantalla (`multipart/form-data`). */
  subir<Cuerpo>(url: string, archivo: Buffer, nombre: string): Promise<Cuerpo> {
    return this.enviar<Cuerpo>('POST', url, comoFormulario(archivo, nombre));
  }

  /** Ante un 429, que no procesó nada, espera lo que pide la respuesta y reintenta. */
  private async enviar<Cuerpo>(method: Metodo, url: string, payload?: object | Formulario): Promise<Cuerpo> {
    for (let intento = 1; ; intento += 1) {
      const respuesta = await this.pedir(method, url, payload);
      if (respuesta.statusCode < 400) return (respuesta.body ? JSON.parse(respuesta.body) : null) as Cuerpo;
      if (respuesta.statusCode !== DEMASIADAS || intento >= INTENTOS) throw fallo(`${method} ${url}`, respuesta);
      const segundos = Number(respuesta.headers['retry-after']) || ESPERA_POR_OMISION_EN_SEGUNDOS;
      await this.esperar(segundos * 1000);
    }
  }

  private async pedir(method: Metodo, url: string, payload?: object | Formulario): Promise<Respuesta> {
    const headers: Record<string, string> = this.cookie ? { cookie: `${COOKIE_DE_SESION}=${this.cookie}` } : {};
    const formulario = payload instanceof Formulario ? payload : null;
    if (formulario) headers['content-type'] = formulario.tipo;
    const cuerpo = formulario ? formulario.bytes : (payload as object | undefined);
    const respuesta = (await this.app.inject({ method, url, payload: cuerpo, headers })) as unknown as Respuesta;
    const nueva = respuesta.cookies.find(({ name }) => name === COOKIE_DE_SESION);
    if (nueva) this.cookie = nueva.value || null;
    return respuesta;
  }
}

/** Una sesión por usuario: cada uno inicia sesión una sola vez, porque el inicio admite 10 intentos por minuto. */
export class SesionesDeDemo {
  private readonly abiertas = new Map<string, ClienteDeDemo>();

  constructor(
    private readonly app: AplicacionDeDemo,
    private readonly contrasena: string,
  ) {}

  /** El primer ingreso de quien recibió una contraseña de otra persona: la cambia y vuelve a entrar con la suya. */
  async estrenar(usuario: string, inicial: string): Promise<ClienteDeDemo> {
    await this.cambiarLaInicial(usuario, inicial);
    return this.de(usuario);
  }

  /** Cambia la temporal sin volver a entrar: el inicio de sesión tiene un tope por minuto. */
  async cambiarLaInicial(usuario: string, inicial: string): Promise<void> {
    const cliente = new ClienteDeDemo(this.app);
    await cliente.iniciarSesion(usuario, inicial);
    await cliente.entrarEnUnaEmpresa();
    await cliente.put('/api/sesion/contrasena', { contrasena: this.contrasena, contrasenaActual: inicial });
  }

  async de(usuario: string): Promise<ClienteDeDemo> {
    const abierta = this.abiertas.get(usuario);
    if (abierta) return abierta;
    const cliente = new ClienteDeDemo(this.app);
    await cliente.iniciarSesion(usuario, this.contrasena);
    this.abiertas.set(usuario, cliente);
    return cliente;
  }
}
