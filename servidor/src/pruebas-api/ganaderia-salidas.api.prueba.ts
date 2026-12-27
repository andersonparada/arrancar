import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const BAJAS = '/api/ganaderia/bajas';
const VENTAS = '/api/ganaderia/ventas';
const COMPRAS = '/api/ganaderia/compras';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;
let contador = 0;

const datosDelAnimal = (cambios: Record<string, unknown> = {}) => ({
  arete: `SA${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2025-03-01',
  fierroAjeno: 'Fierro X',
  ...cambios,
});

const nuevoAnimal = async (): Promise<string> => {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    ...datosDelAnimal(),
    fechaDeAlta: '2026-02-01',
    localidadId: finca,
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const estadoDelAnimal = async (id: string) =>
  (await comoPropietario<{ estado: string }>('select estado from ganaderia.animales where id = $1', [id]))[0]?.estado;

const auditadas = (recurso: string, accion: string, registroId?: string) =>
  comoPropietario(
    `select 1 from core.auditoria where recurso = $1 and accion = $2 and ($3::text is null or registro_id = $3::text)`,
    [recurso, accion, registroId ?? null],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Salidas', usuario: 'propietariosalidas', modulos });
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'SAL-1');
});

describe('bajas por API', () => {
  it('da de baja por muerte, calcula el soporte con el acta, y al anular el animal vuelve al hato', async () => {
    const animalId = await nuevoAnimal();
    const baja = { animalId, fecha: '2026-03-01', tipo: 'muerte', causa: 'enfermedad' };

    const hecha = await cuenta.propietario.post(BAJAS, baja);
    const id = hecha.cuerpo.baja.id as string;

    expect(hecha.estado).toBe(201);
    expect(hecha.cuerpo.baja).toMatchObject({ soporte: 'sin_soporte', tipo: 'muerte' });
    expect(await estadoDelAnimal(animalId)).toBe('dado_de_baja');

    const acta = { clase: 'acta_notarial', numero: 'A-1', fecha: '2026-03-02', emitidoPor: 'Notario' };
    expect((await cuenta.propietario.post(`${BAJAS}/${id}/documentos`, acta)).estado).toBe(201);
    expect((await cuenta.propietario.get(`${BAJAS}/${id}`)).cuerpo.soporte).toBe('suficiente');

    const anulada = await cuenta.propietario.post(`${BAJAS}/${id}/anulacion`, { motivo: 'Fue un error de captura' });
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado' });
    expect(await estadoDelAnimal(animalId)).toBe('en_hato');
    expect(await auditadas('ganaderia.bajas', 'anular', id)).toHaveLength(1);
  });

  it('rechaza la baja de un animal que ya salió y quitar un documento queda en la auditoría', async () => {
    const animalId = await nuevoAnimal();
    const hecha = await cuenta.propietario.post(BAJAS, {
      animalId,
      fecha: '2026-03-01',
      tipo: 'robo',
      detalleDeCausa: 'Se lo llevaron de noche del potrero',
    });
    const id = hecha.cuerpo.baja.id as string;
    const repetida = await cuenta.propietario.post(BAJAS, {
      animalId,
      fecha: '2026-03-02',
      tipo: 'extravio',
      detalleDeCausa: 'No apareció',
    });
    const doc = { clase: 'certificacion_de_denuncia', numero: 'D-1', fecha: '2026-03-02', emitidoPor: 'PNC' };
    const agregado = await cuenta.propietario.post(`${BAJAS}/${id}/documentos`, doc);

    const quitado = await cuenta.propietario.delete(`${BAJAS}/${id}/documentos/${agregado.cuerpo.id}`);

    expect(repetida.estado).toBeGreaterThanOrEqual(400);
    expect(quitado.estado).toBe(204);
    expect(await auditadas('ganaderia.documentos', 'quitar', agregado.cuerpo.id as string)).toHaveLength(1);
  });

  it('exige el permiso de ver para leer las bajas', async () => {
    const sin = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Sin', apellidos: 'Bajas', permisos: [] });
    expect((await sin.get(BAJAS)).estado).toBe(403);
  });
});

describe('ventas por API', () => {
  it('vende varios animales, queda sin documento y al anular vuelven al hato', async () => {
    const animales = [await nuevoAnimal(), await nuevoAnimal()];
    const venta = {
      fecha: '2026-03-01',
      animalIds: animales,
      cliente: 'Coyote Pérez',
      pesoTotalKg: '800',
      precioTotal: '16000.00',
      moneda: 'GTQ',
    };

    const hecha = await cuenta.propietario.post(VENTAS, venta);
    const id = hecha.cuerpo.venta.id as string;

    expect(hecha.estado).toBe(201);
    expect(hecha.cuerpo.venta).toMatchObject({ cabezas: 2, estado: 'vigente' });
    expect(hecha.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('venta_sin_documento');
    expect(await estadoDelAnimal(animales[0] as string)).toBe('dado_de_baja');

    const anulada = await cuenta.propietario.post(`${VENTAS}/${id}/anulacion`, { motivo: 'Venta mal capturada' });
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado' });
    expect(await estadoDelAnimal(animales[1] as string)).toBe('en_hato');
    expect(await auditadas('ganaderia.ventas', 'anular', id)).toHaveLength(1);
  });

  it('rechaza una venta con precio sin moneda y animales repetidos', async () => {
    const animalId = await nuevoAnimal();
    const sinMoneda = await cuenta.propietario.post(VENTAS, {
      fecha: '2026-03-01',
      animalIds: [animalId],
      cliente: 'Comprador',
      precioTotal: '1000.00',
    });
    const repetidos = await cuenta.propietario.post(VENTAS, {
      fecha: '2026-03-01',
      animalIds: [animalId, animalId],
      cliente: 'Comprador',
    });

    expect(sinMoneda.estado).toBe(400);
    expect(repetidos.estado).toBe(400);
    expect(await estadoDelAnimal(animalId)).toBe('en_hato');
  });

  it('lista solo las ventas sin documento de días anteriores', async () => {
    const animalId = await nuevoAnimal();
    await cuenta.propietario.post(VENTAS, { fecha: '2026-03-01', animalIds: [animalId], cliente: 'Sin papel' });

    const lista = await cuenta.propietario.get(`${VENTAS}?sinDocumento=true`);

    expect(lista.cuerpo.some((v: { cliente: string }) => v.cliente === 'Sin papel')).toBe(true);
    expect(lista.cuerpo.every((v: { sinDocumento: boolean }) => v.sinDocumento)).toBe(true);
  });
});

describe('compras por API', () => {
  const compra = (cantidad: number) => ({
    fecha: '2026-03-01',
    localidadId: finca,
    proveedor: 'Finca Vecina',
    precioTotal: '9000.00',
    moneda: 'GTQ',
    precioIncluyeIva: false,
    animales: Array.from({ length: cantidad }, () => datosDelAnimal({ propiedad: undefined })),
  });

  it('registra la compra, da de alta a los animales y al anular los elimina con su rastro', async () => {
    const hecha = await cuenta.propietario.post(COMPRAS, compra(2));
    const id = hecha.cuerpo.compra.id as string;
    const animales = hecha.cuerpo.compra.animales as { id: string }[];

    expect(hecha.estado).toBe(201);
    expect(animales).toHaveLength(2);
    expect(hecha.cuerpo.compra).toMatchObject({ cabezas: 2, estado: 'vigente' });

    const anulada = await cuenta.propietario.post(`${COMPRAS}/${id}/anulacion`, {
      motivo: 'Compra capturada dos veces',
    });
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado' });
    expect(await estadoDelAnimal((animales[0] as { id: string }).id)).toBeUndefined();
    expect(await auditadas('ganaderia.compras', 'anular', id)).toHaveLength(1);
    expect(await auditadas('ganaderia.animales', 'eliminar', (animales[0] as { id: string }).id)).toHaveLength(1);
  });

  it('no deja eliminar un animal de la compra, y la compra se anula aunque sus animales se hayan pesado', async () => {
    const hecha = await cuenta.propietario.post(COMPRAS, compra(1));
    const id = hecha.cuerpo.compra.id as string;
    const animalId = (hecha.cuerpo.compra.animales as { id: string }[])[0]?.id as string;
    const pesaje = { animalId, fecha: '2026-03-05', pesoKg: '350', metodo: 'bascula' };

    const eliminado = await cuenta.propietario.delete(`/api/ganaderia/animales/${animalId}`);
    const pesado = await cuenta.propietario.post('/api/ganaderia/pesajes', pesaje);
    const pesajeId = (await comoPropietario(`select id from ganaderia.pesajes where animal_id = $1`, [animalId]))[0]
      ?.id as string;
    const anulada = await cuenta.propietario.post(`${COMPRAS}/${id}/anulacion`, {
      motivo: 'Compra capturada dos veces',
    });

    expect(eliminado.estado).toBe(422);
    expect(eliminado.cuerpo.error.mensaje).toContain('anule la compra');
    expect(pesado.estado).toBe(201);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado' });
    expect(await estadoDelAnimal(animalId)).toBeUndefined();
    expect(await auditadas('ganaderia.pesajes', 'eliminar', pesajeId)).toHaveLength(1);
  });

  it('rechaza una compra sin animales y a quien no tiene el permiso de ver', async () => {
    const vacia = await cuenta.propietario.post(COMPRAS, compra(0));
    const sin = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Sinc', apellidos: 'Compras', permisos: [] });
    const ajeno: ClienteApi = sin;

    expect(vacia.estado).toBe(400);
    expect((await ajeno.get(COMPRAS)).estado).toBe(403);
  });
});

describe('errores que marcan su campo', () => {
  it('una venta anterior al alta habla de la venta, dice de qué animal y marca la fecha', async () => {
    const animalId = await nuevoAnimal();

    const venta = await cuenta.propietario.post(VENTAS, { fecha: '2026-01-15', animalIds: [animalId], cliente: 'Ana' });

    expect(venta.estado).toBe(400);
    expect(venta.cuerpo.error.mensaje).toMatch(
      /^La venta no puede ser anterior al alta del animal SA\d+ \(01\/02\/2026\)/,
    );
    expect(venta.cuerpo.error.detalles).toEqual({ campo: 'fecha' });
  });

  it('una compra con un arete que ya está en el hato dice cuál y en qué renglón', async () => {
    const primero = datosDelAnimal();
    await cuenta.propietario.post('/api/ganaderia/animales', {
      ...primero,
      fechaDeAlta: '2026-02-01',
      localidadId: finca,
    });

    const compra = await cuenta.propietario.post(COMPRAS, {
      fecha: '2026-03-01',
      localidadId: finca,
      proveedor: 'Don Luis',
      animales: [datosDelAnimal(), datosDelAnimal({ arete: primero.arete })],
    });

    expect(compra.estado).toBe(409);
    expect(compra.cuerpo.error.detalles).toEqual([
      { campo: 'animales.1.arete', mensaje: `El arete ${primero.arete} ya existe en el hato.` },
    ]);
  });
});
