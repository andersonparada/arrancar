import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, nitValido, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  documentoDeVentaDePrueba,
  registrarCliente,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const VENTAS = '/api/ganaderia/ventas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;
let clienteId: string;
let conceptoDeIngresoId: string;
let contador = 0;

const nuevoAnimal = async (): Promise<string> => {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `PL${++contador}`,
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
  const hecha = await cuenta.propietario.post(VENTAS, {
    fecha: '2026-03-01',
    animalIds: [await nuevoAnimal()],
    cliente: 'Coyote Pérez',
  });
  expect(hecha.estado).toBe(201);
  return hecha.cuerpo.venta.id as string;
};

/** Una factura FEL registrada directo en el libro: no va a ninguna cartera (`destino` nulo). */
const facturaDeVenta = async (): Promise<{ id: string; autorizacionFel: string }> => {
  const autorizacionFel = crypto.randomUUID();
  const escenario = { clienteId, conceptoId: conceptoDeIngresoId } as EscenarioDeVentas;
  const cuerpo = documentoDeVentaDePrueba(escenario, { autorizacionFel, tipoDte: 'FACT', tipo: undefined });
  const creada = await cuenta.propietario.post(RUTA_DOCUMENTOS_DE_VENTA, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return { id: creada.cuerpo.documento.id as string, autorizacionFel };
};

const ligarFactura = (ventaId: string, referencia: string) =>
  cuenta.propietario.post(`${VENTAS}/${ventaId}/documento`, { modulo: 'libro-de-ventas', referencia });

beforeAll(async () => {
  instalarDestinoFalso();
  const modulos = ['terceros', 'parcelas', 'ganaderia', 'libro-de-compras', 'libro-de-ventas'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'GanParaLigar', usuario: 'propietarioganparaligar', modulos });
  await configurarEmpresa(cuenta);
  clienteId = (await registrarCliente(cuenta, 'Distribuidora Quiroa', { nit: nitValido('7654321') })).clienteId;
  const ingreso = await cuenta.propietario.post('/api/libro-de-ventas/conceptos-de-ingreso', {
    nombre: 'Venta de ganado',
    tipo: 'bien',
    activo: true,
  });
  conceptoDeIngresoId = ingreso.cuerpo.id as string;
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'PL-1');
});
afterAll(() => vi.restoreAllMocks());

interface Ofrecido {
  referencia: string;
  total: string | null;
  moneda: string | null;
}

describe('elegir la factura de una lista', () => {
  it('sin anular, sin ligar a otra venta y con montos solo para quien ve los documentos', async () => {
    const [ganado, otra] = [await ventaDeGanado(), await ventaDeGanado()];
    const [libre, ligada, anulada] = [await facturaDeVenta(), await facturaDeVenta(), await facturaDeVenta()];
    await ligarFactura(otra, ligada.autorizacionFel);
    await cuenta.propietario.post(`${RUTA_DOCUMENTOS_DE_VENTA}/${anulada.id}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });
    const caporal = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Capo',
      apellidos: 'Ligas',
      permisos: ['ganaderia.ventas.ligar'],
    });
    const { id: capoId } = (await caporal.get('/api/sesion')).cuerpo.usuario;
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${capoId}`, { localidadIds: [finca] });
    const ruta = `${VENTAS}/${ganado}/documentos-para-ligar?modulo=libro-de-ventas`;

    const conMontos = await cuenta.propietario.get(ruta);
    const sinMontos = await caporal.get(ruta);

    expect(conMontos.estado, JSON.stringify(conMontos.cuerpo)).toBe(200);
    const ofrecidos = conMontos.cuerpo.documentos as Ofrecido[];
    expect(ofrecidos.map((d) => d.referencia)).toEqual([libre.autorizacionFel]);
    expect(ofrecidos[0]?.total).toMatch(/^\d+\.\d{2}$/);
    expect(sinMontos.estado, JSON.stringify(sinMontos.cuerpo)).toBe(200);
    expect(sinMontos.cuerpo.documentos).toMatchObject([{ total: null, moneda: null }]);
  });
});

describe('la ficha dice qué factura se ligó', () => {
  it('con su número, comprador y total, y avisa de que el comprador es otro', async () => {
    const ganado = await ventaDeGanado();
    const { autorizacionFel } = await facturaDeVenta();

    const ligada = await ligarFactura(ganado, autorizacionFel);
    const ficha = await cuenta.propietario.get(`${VENTAS}/${ganado}`);

    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBeLessThan(300);
    expect(ficha.cuerpo.documentoLigado).toMatchObject({
      cliente: 'Distribuidora Quiroa',
      total: '1120.00',
      otroComprador: true,
      otroMonto: false,
    });
    expect(ficha.cuerpo.documentoLigado.numero).toMatch(/^A-\d+$/);
    const lista = await cuenta.propietario.get(VENTAS);
    const enLaLista = (lista.cuerpo as { id: string }[]).find((venta) => venta.id === ganado);
    expect(enLaLista).toMatchObject({ documentoLigado: ficha.cuerpo.documentoLigado });
  });
});

interface EnLaLista {
  id: string;
  documentoDeVentaId: string | null;
  documentoLigado?: { total: string | null; moneda: string | null; otroMonto: boolean };
}

const ventaEnLaLista = async (cliente: CuentaDePrueba['propietario'], ventaId: string): Promise<EnLaLista> => {
  const lista = await cliente.get(VENTAS);
  expect(lista.estado, JSON.stringify(lista.cuerpo)).toBe(200);
  return (lista.cuerpo as EnLaLista[]).find((venta) => venta.id === ventaId)!;
};

const ventaConFactura = async (): Promise<string> => {
  const ganado = await ventaDeGanado();
  const ligada = await ligarFactura(ganado, (await facturaDeVenta()).autorizacionFel);
  expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBeLessThan(300);
  return ganado;
};

describe('quién ve qué de la factura ligada en la lista', () => {
  it('sin permiso de ver los documentos del libro, sale la factura sin sus montos', async () => {
    const ganado = await ventaConFactura();
    const mirador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Mira',
      apellidos: 'Ventas',
      permisos: ['ganaderia.ventas.ver'],
    });
    const { id } = (await mirador.get('/api/sesion')).cuerpo.usuario;
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [finca] });

    const venta = await ventaEnLaLista(mirador, ganado);

    expect(venta.documentoLigado).toMatchObject({ total: null, moneda: null, otroMonto: false });
  });

  it('con el Libro de ventas apagado, la venta sale sin los datos de su factura', async () => {
    const ganado = await ventaConFactura();
    const clave = [cuenta.cuentaId, 'libro-de-ventas'];
    await comoPropietario('delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = $2', clave);

    const venta = await ventaEnLaLista(cuenta.propietario, ganado);

    await comoPropietario('insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, $2)', clave);
    expect(venta.documentoDeVentaId).not.toBeNull();
    expect(venta.documentoLigado).toBeUndefined();
  });
});
