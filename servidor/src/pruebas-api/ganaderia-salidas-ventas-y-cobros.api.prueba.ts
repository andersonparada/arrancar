import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  autorizarVenta,
  prepararVentas,
  VENTAS as VENTAS_DE_CARTERA,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const VENTAS = '/api/ganaderia/ventas';
const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let finca: string;
let contador = 0;

const nuevoAnimal = async (): Promise<string> => {
  const creado = await e.cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `VC${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fechaDeAlta: '2026-02-01',
    localidadId: finca,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const ventaDeGanado = async (): Promise<string> => {
  const hecha = await e.cuenta.propietario.post(VENTAS, {
    fecha: '2026-03-01',
    animalIds: [await nuevoAnimal()],
    cliente: 'Coyote Pérez',
  });
  expect(hecha.estado).toBe(201);
  return hecha.cuerpo.venta.id as string;
};

const ventaDeControl = async () => {
  const respuesta = await e.vendedor.post(VENTAS_DE_CARTERA, ventaDe(e));
  expect(respuesta.estado).toBe(201);
  return respuesta.cuerpo as { id: string; numero: number; fecha: string };
};

const anularControl = async (ventaId: string) => {
  const autorizacionId = await autorizarVenta(e, {
    accion: 'anular_venta',
    referencia: ventaId,
    montoEnCentavos: 5000,
  });
  return e.vendedor.post(`${VENTAS_DE_CARTERA}/${ventaId}/anular`, { motivo: 'Error de registro', autorizacionId });
};

/** Pasa una venta de control a una segunda numeración (otra serie) con el correlativo dado: el mismo número ese día. */
const ponerEnOtraNumeracion = async (ventaId: string, numero: number): Promise<void> => {
  const forma = await e.cuenta.propietario.post(`/api/cuentas-por-cobrar/formas`, {
    nombre: 'Mostrador dos',
    activa: true,
    tituloDelComprobante: 'Comprobante de venta',
    plantilla: 'ticket_80',
    admiteCredito: false,
    aplicaATodasLasCajas: true,
    aplicaATodosLosUsuarios: true,
    cajas: [],
    usuarios: [],
    prefijo: 'CW',
  });
  const [otra] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.numeraciones_de_control where forma_id = $1',
    [forma.cuerpo.id],
  );
  await comoPropietario(
    `update cuentas_por_cobrar.ventas set forma_id = $1, numeracion_id = $2, numero = $3::integer,
       numero_impreso = 'CW-' || lpad($3::text, 6, '0') where id = $4`,
    [forma.cuerpo.id, otra!.id, numero, ventaId],
  );
};

const auditadas = (accion: string, registroId: string) =>
  comoPropietario(
    `select 1 from core.auditoria where recurso = 'ganaderia.ventas' and accion = $1 and registro_id = $2`,
    [accion, registroId],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia', 'cuentas-por-cobrar'];
  e = await prepararVentas(entorno, 'GanVentasCobros', modulos);
  finca = await crearLocalidadDePrueba(e.cuenta.propietario, 'VC-1');
});

describe('venta de ganado ligada a una venta de Ventas y cobros', () => {
  it('se liga por número y fecha, se desliga con rastro y el mismo documento no sirve a dos ventas', async () => {
    const [ganado, otra] = [await ventaDeGanado(), await ventaDeGanado()];
    const control = await ventaDeControl();
    const liga = { modulo: 'cuentas-por-cobrar', referencia: String(control.numero), fecha: control.fecha };

    const ligada = await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, liga);
    const repetida = await e.cuenta.propietario.post(`${VENTAS}/${otra}/documento`, liga);
    const desligada = await e.cuenta.propietario.delete(`${VENTAS}/${ganado}/documento`);

    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(200);
    expect(ligada.cuerpo).toMatchObject({ documentoDeVentaId: control.id, sinDocumento: false });
    expect(repetida.cuerpo.error.codigo).toBe('documento_de_venta_ya_ligado');
    expect(desligada.estado).toBe(200);
    expect(desligada.cuerpo.documentoDeVentaId).toBeNull();
    expect(await auditadas('quitar', ganado)).toHaveLength(1);
  });

  it('si Ventas y cobros anula su venta, la venta de ganado queda con «documento anulado»', async () => {
    const ganado = await ventaDeGanado();
    const control = await ventaDeControl();
    await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, {
      modulo: 'cuentas-por-cobrar',
      referencia: String(control.numero),
      fecha: control.fecha,
    });

    const anulada = await anularControl(control.id);
    const ficha = await e.cuenta.propietario.get(`${VENTAS}/${ganado}`);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(ficha.cuerpo).toMatchObject({ estado: 'vigente', documentoAnulado: true });
  });
});

describe('elegir la venta de una lista', () => {
  const ofrecidas = async (ganado: string) => {
    const lista = await e.cuenta.propietario.get(`${VENTAS}/${ganado}/documentos-para-ligar?modulo=cuentas-por-cobrar`);
    expect(lista.estado, JSON.stringify(lista.cuerpo)).toBe(200);
    return lista.cuerpo.documentos as { referencia: string; fecha: string; total: string | null }[];
  };

  it('ofrece las vigentes sin ligar y la elegida se liga con lo que trae la lista, aunque el número se repita', async () => {
    const [ganado, otra] = [await ventaDeGanado(), await ventaDeGanado()];
    const [libre, anulada] = [await ventaDeControl(), await ventaDeControl()];
    await anularControl(anulada.id);
    const antes = await ofrecidas(ganado);
    const elegida = antes.find((documento) => documento.referencia === libre.id)!;

    const ligada = await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, {
      modulo: 'cuentas-por-cobrar',
      referencia: elegida.referencia,
      fecha: elegida.fecha,
    });

    expect(elegida.total).toMatch(/^\d+\.\d{2}$/);
    expect(antes.map((d) => d.referencia)).not.toContain(anulada.id);
    expect(ligada.cuerpo).toMatchObject({ documentoDeVentaId: libre.id });
    expect((await ofrecidas(otra)).map((d) => d.referencia)).not.toContain(libre.id);
  });
});

describe('reglas de la liga de la venta de ganado', () => {
  it('una venta de ganado anulada no se liga a un documento', async () => {
    const ganado = await ventaDeGanado();
    const control = await ventaDeControl();
    await e.cuenta.propietario.post(`${VENTAS}/${ganado}/anulacion`, { motivo: 'Error de registro' });

    const ligada = await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, {
      modulo: 'cuentas-por-cobrar',
      referencia: String(control.numero),
      fecha: control.fecha,
    });

    expect(ligada.cuerpo.error.codigo).toBe('cambio_sin_efecto');
  });

  it('si dos ventas de otra numeración coinciden con el número y la fecha, no liga ninguna en silencio', async () => {
    const ganado = await ventaDeGanado();
    const [primera, segunda] = [await ventaDeControl(), await ventaDeControl()];
    await ponerEnOtraNumeracion(segunda.id, primera.numero);

    const ligada = await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, {
      modulo: 'cuentas-por-cobrar',
      referencia: String(primera.numero),
      fecha: primera.fecha,
    });

    expect(ligada.cuerpo.error.codigo).toBe('venta_ambigua');
  });
});

describe('la venta de Ventas y cobros en la lista de ventas de ganado', () => {
  const enLaLista = async (cliente: ClienteApi, ventaId: string) => {
    const lista = await cliente.get(VENTAS);
    expect(lista.estado, JSON.stringify(lista.cuerpo)).toBe(200);
    return (lista.cuerpo as { id: string; documentoLigado?: { total: string | null } }[]).find((v) => v.id === ventaId);
  };

  it('sale con sus datos para quien ve esa caja y sin ellos para quien no la ve', async () => {
    const ganado = await ventaDeGanado();
    const control = await ventaDeControl();
    await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, {
      modulo: 'cuentas-por-cobrar',
      referencia: String(control.numero),
      fecha: control.fecha,
    });
    const mirador = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Mira',
      apellidos: 'Ganado',
      permisos: ['ganaderia.ventas.ver'],
    });
    const { id } = (await mirador.get('/api/sesion')).cuerpo.usuario;
    await e.cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [finca] });

    const delPropietario = await enLaLista(e.cuenta.propietario, ganado);
    const delAjeno = await enLaLista(mirador, ganado);

    expect(delPropietario?.documentoLigado?.total).toMatch(/^\d+\.\d{2}$/);
    expect(delAjeno).toBeDefined();
    expect(delAjeno?.documentoLigado).toBeUndefined();
  });
});
