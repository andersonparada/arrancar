/** VISTA-96-E: la venta de Ventas y cobros y su factura del Libro son el mismo respaldo de una venta de ganado. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { prepararFacturaDelDia, type EscenarioDelDia } from './ventas-del-dia.soporte.js';
import { anularFactura } from './ventas-ligadas.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const VENTAS = '/api/ganaderia/ventas';
const CARTERA = 'cuentas-por-cobrar';
const LIBRO = 'libro-de-ventas';
const entorno = usarEntornoApi();
let e: EscenarioDelDia;
let finca: string;
let contador = 0;

beforeAll(async () => {
  e = await prepararFacturaDelDia(entorno, 'ganventaysufactura', ['parcelas', 'ganaderia']);
  finca = await crearLocalidadDePrueba(e.cuenta.propietario, 'VF-1');
});

const ventaDeGanado = async (localidadId = finca): Promise<string> => {
  const animal = await e.cuenta.propietario.post('/api/ganaderia/animales', {
    ...{ arete: `VF${++contador}`, especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' },
    ...{ fechaDeNacimiento: '2025-03-01', fechaDeAlta: '2026-02-01', localidadId, fierroAjeno: 'Fierro X' },
  });
  expect(animal.estado, JSON.stringify(animal.cuerpo)).toBe(201);
  const hecha = await e.cuenta.propietario.post(VENTAS, {
    ...{ fecha: '2026-03-01', animalIds: [animal.cuerpo.animal.id], cliente: 'Coyote Pérez' },
  });
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
  return hecha.cuerpo.venta.id as string;
};

/** Una venta anotada sin factura, con la liga que la busca por su número y su fecha. */
const ventaAnotada = async () => {
  const { id } = await e.venta('20.00');
  const { cuerpo } = await e.dueno.get(`/api/${P}/ventas/${id}`);
  return { id, porCartera: { modulo: CARTERA, referencia: String(cuerpo.numero), fecha: HOY } };
};

const porLibro = (autorizacion: string) => ({ modulo: LIBRO, referencia: autorizacion });

let facturas = 0;

const registrarSuFactura = async (ventaId: string) => {
  const autorizacion = randomUUID();
  const numero = String(++facturas);
  const hecha = await e.dueno.post(`/api/${P}/ventas/${ventaId}/registrar-factura`, {
    ...{ tipoDte: 'FPEQ', serie: 'SU', numero, autorizacion, fechaDeEmision: HOY },
  });
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
  return { ...porLibro(autorizacion), numero: `SU-${numero}` };
};

const facturaDelDia = async (ventas: { id: string }[]) => {
  const autorizacionFel = randomUUID();
  const hecha = await e.factura(`${(20 * ventas.length).toFixed(2)}`, {
    ...{ ventas, autorizacionFel, tipoDte: 'FPEQ', tipo: undefined },
  });
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
  return { ...porLibro(autorizacionFel), id: hecha.cuerpo.documento.id as string };
};

const ligar = (ganado: string, { modulo, referencia, fecha }: Record<string, string>) =>
  e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, { modulo, referencia, ...(fecha && { fecha }) });

const ligada = async (ganado: string, liga: Record<string, string>) => {
  const respuesta = await ligar(ganado, liga);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const ocupado = async (ganado: string, liga: Record<string, string>) => {
  const respuesta = await ligar(ganado, liga);
  expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('documento_de_venta_ya_ligado');
  return respuesta.cuerpo.error.mensaje as string;
};

const ofrecidos = async (ganado: string, modulo: string): Promise<string[]> => {
  const respuesta = await e.cuenta.propietario.get(`${VENTAS}/${ganado}/documentos-para-ligar?modulo=${modulo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo.documentos as { referencia: string }[]).map((documento) => documento.referencia);
};

describe('la venta y su factura anotada con «Registrar su factura»', () => {
  it('ligada la factura, su venta no se ofrece ni se acepta; al soltarla queda libre', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    const factura = await registrarSuFactura(venta.id);
    expect(await ofrecidos(b, CARTERA)).toContain(venta.id);
    await ligada(a, factura);

    expect(await ofrecidos(b, CARTERA)).not.toContain(venta.id);
    await ocupado(b, venta.porCartera);
    await ligada(a, venta.porCartera);
    await e.cuenta.propietario.delete(`${VENTAS}/${a}/documento`);
    await ligada(b, venta.porCartera);
  });

  it('ligada la venta, su factura no se ofrece ni se acepta, y la tarjeta dice la factura', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    const factura = await registrarSuFactura(venta.id);
    await ligada(a, venta.porCartera);

    expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
    await ocupado(b, factura);
    const ficha = await e.cuenta.propietario.get(`${VENTAS}/${a}`);
    expect(ficha.cuerpo.documentoLigado).toMatchObject({ factura: factura.numero });
  });

  it('la venta ligada antes de tener factura también la cubre cuando se registra', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    await ligada(a, venta.porCartera);
    const factura = await registrarSuFactura(venta.id);

    expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
    await ocupado(b, factura);
  });

  it('dos personas a la vez, una con la venta y otra con la factura: solo entra una', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    const factura = await registrarSuFactura(venta.id);

    const respuestas = await Promise.all([ligar(a, venta.porCartera), ligar(b, factura)]);

    expect(respuestas.filter((respuesta) => respuesta.estado === 200)).toHaveLength(1);
    const rechazada = respuestas.find((respuesta) => respuesta.estado !== 200);
    expect(['documento_de_venta_ya_ligado', 'duplicado']).toContain(rechazada?.cuerpo.error.codigo);
  });
});

describe('la factura que cubre varias ventas', () => {
  it('ligada una de sus ventas, ni la factura ni la otra; al anular la factura quedan libres', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const [uno, dos] = [await ventaAnotada(), await ventaAnotada()];
    const factura = await facturaDelDia([uno, dos]);
    await ligada(a, uno.porCartera);

    expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
    expect(await ofrecidos(b, CARTERA)).not.toContain(dos.id);
    await ocupado(b, factura);
    await ocupado(b, dos.porCartera);
    expect((await anularFactura(e, factura.id)).estado).toBe(200);
    await ligada(b, dos.porCartera);
  });

  it('ligada la factura, ninguna de sus ventas', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const [uno, dos] = [await ventaAnotada(), await ventaAnotada()];
    await ligada(a, await facturaDelDia([uno, dos]));

    await ocupado(b, uno.porCartera);
    await ocupado(b, dos.porCartera);
  });
});

describe('lo que no quita la protección', () => {
  it('con Ventas y cobros apagado, la factura de la venta ligada sigue ocupada', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    await ligada(a, venta.porCartera);
    const factura = await registrarSuFactura(venta.id);
    const clave = [e.cuenta.cuentaId, CARTERA];
    await comoPropietario('delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = $2', clave);
    try {
      expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
      await ocupado(b, factura);
    } finally {
      await comoPropietario('insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, $2)', clave);
    }
  });

  it('la otra venta de ganado es de una finca que no se ve: se rechaza sin decir cuál', async () => {
    const otraFinca = await crearLocalidadDePrueba(e.cuenta.propietario, 'VF-2');
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado(otraFinca)];
    const venta = await ventaAnotada();
    await ligada(a, venta.porCartera);
    const factura = await registrarSuFactura(venta.id);
    // La persona que ya entró: otro inicio de sesión pasa el límite de diez por minuto del archivo.
    const capataz = e.sinTranscribir;
    const { id } = (await capataz.get('/api/sesion')).cuerpo.usuario;
    await comoPropietario(
      `insert into core.rol_permisos (rol_id, permiso)
       select rol_id, 'ganaderia.ventas.ligar' from core.usuario_roles where usuario_id = $1`,
      [id],
    );
    await comoPropietario(
      'insert into empresas.accesos_a_localidades (empresa_id, usuario_id, localidad_id) values ($1, $2, $3)',
      [e.cuenta.empresaId, id, otraFinca],
    );

    const respuesta = await capataz.post(`${VENTAS}/${b}/documento`, porLibro(factura.referencia));

    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'documento_de_venta_ya_ligado',
      mensaje: 'El documento ya respalda otra venta de ganado.',
    });
  });
});
