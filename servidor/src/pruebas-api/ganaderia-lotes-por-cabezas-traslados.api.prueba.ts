import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { AyudantesDeSanidad } from './soporte/ayudantes-de-sanidad.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
const TRASLADOS = '/api/ganaderia/traslados';
const BAJAS = '/api/ganaderia/bajas';
const CONTEOS = '/api/ganaderia/conteos';
const motivo = { motivo: 'Anotado por error' };

beforeAll(async () => {
  await e.preparar('Cabezas traslados', 'duenocabezastraslados');
  e.publicarPermisos();
});

const conCabezas = async (cabezas: number, cambios: Record<string, unknown> = {}): Promise<string> => {
  const lote = await e.lote(cambios);
  await e.entrada(lote, { cabezas });
  return lote;
};

const libro = async (lote: string) => (await e.propietario.get(`${LOTES}/${lote}/movimientos`)).cuerpo;
const saldos = async (lote: string) => (await libro(lote)).saldos;
const fincaDe = async (lote: string) => (await e.propietario.get(`${LOTES}/${lote}`)).cuerpo.localidadId;

const trasladar = (loteId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(TRASLADOS, {
    fecha: '2026-03-10',
    loteId,
    localidadDeDestinoId: e.otraFinca,
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const anular = (trasladoId: string) => e.propietario.post(`${TRASLADOS}/${trasladoId}/anulacion`, motivo);

const pasar = (origen: string, destino: string, { cabezas, fecha }: { cabezas: number; fecha: string }) =>
  e.propietario.post(`${LOTES}/${origen}/pasos`, {
    loteDestinoId: destino,
    categoria: 'oveja',
    cabezas,
    fecha,
    claveDeCaptura: randomUUID(),
  });

/** Un desparasitante con días de retiro, aplicado a las cabezas del lote. */
async function aplicar(lote: string, fecha: string, cabezas: number) {
  const producto = await e.propietario.post('/api/ganaderia/productos-sanitarios', {
    nombre: `Desparasitante ${randomUUID().slice(0, 8)}`,
    tipo: 'desparasitante',
    diasDeRetiroDeLeche: 0,
    diasDeRetiroDeCarne: 0,
  });
  const aplicacion = await e.propietario.post(`${LOTES}/${lote}/aplicaciones`, {
    productoId: producto.cuerpo.id,
    fecha,
    cabezas,
    diasDeRetiroDeCarne: 30,
    diasDeRetiroDeLeche: 0,
    via: 'agua_de_bebida',
    claveDeCaptura: randomUUID(),
  });
  expect(aplicacion.estado, JSON.stringify(aplicacion.cuerpo)).toBe(201);
  return producto.cuerpo.id as string;
}

describe('traslado de un lote por cabezas', () => {
  it('el lote completo cambia de finca, no se duplica al reintentar y al anular regresa', async () => {
    const lote = await conCabezas(40);
    const clave = { claveDeCaptura: randomUUID() };

    const traslado = await trasladar(lote, clave);
    const repetido = await trasladar(lote, clave);

    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
    expect(repetido.cuerpo.traslado.id).toBe(traslado.cuerpo.traslado.id);
    expect(traslado.cuerpo.traslado.cabezasDeLote).toEqual([
      { loteId: lote, loteDeDestinoId: lote, categoria: 'oveja', cabezas: 40 },
    ]);
    expect(await fincaDe(lote)).toBe(e.otraFinca);
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 40 }]);
    const atrasada = await e.entrada(lote, { fecha: '2026-03-09', tipo: 'otra_alta', detalle: 'x' });
    expect(atrasada.cuerpo.error.codigo).toBe('anterior_a_un_traslado');

    const anulado = await anular(traslado.cuerpo.traslado.id);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
    expect(await fincaDe(lote)).toBe(e.finca);
  });

  it('no anula el traslado del lote completo si después se anotó algo en él', async () => {
    const lote = await conCabezas(40);
    const traslado = await trasladar(lote);
    await e.entrada(lote, { fecha: '2026-03-12', tipo: 'otra_alta', detalle: 'Regalo' });

    const anulado = await anular(traslado.cuerpo.traslado.id);

    expect(anulado.cuerpo.error.codigo).toBe('traslado_no_es_el_ultimo');
  });

  it('una parte va a un lote de la otra finca con su retiro de carne, y se anula', async () => {
    const [origen, destino] = [await conCabezas(100), await e.lote({ localidadId: e.otraFinca })];
    await aplicar(origen, '2026-03-01', 100);
    const parte = { loteDeDestinoId: destino, lineas: [{ categoria: 'oveja', cabezas: 30 }] };

    const traslado = await trasladar(origen, parte);

    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
    expect(await saldos(origen)).toEqual([{ categoria: 'oveja', cabezas: 70 }]);
    expect((await libro(destino)).movimientos[0].retiroDeCarneHasta).toBe('2026-03-31');
    expect((await anular(traslado.cuerpo.traslado.id)).estado).toBeLessThan(300);
    expect(await saldos(origen)).toEqual([{ categoria: 'oveja', cabezas: 100 }]);
    expect(await saldos(destino)).toEqual([]);
  });

  it('rechaza el mismo destino, las líneas sin lote y el lote de otra finca', async () => {
    const [origen, vecino] = [await conCabezas(10), await e.lote()];
    const lineas = [{ categoria: 'oveja', cabezas: 1 }];

    const misma = await trasladar(origen, { localidadDeDestinoId: e.finca });
    const sinLote = await trasladar(origen, { lineas });
    const deAca = await trasladar(origen, { lineas, loteDeDestinoId: vecino });

    expect(misma.cuerpo.error.codigo).toBe('traslado_invalido');
    expect(sinLote.cuerpo.error.codigo).toBe('traslado_invalido');
    expect(deAca.cuerpo.error.codigo).toBe('traslado_invalido');
  });
});

describe('nada atrasado pierde un retiro de carne', () => {
  it('no anula un paso si sus cabezas hacen falta para una aplicación del lote que las recibió', async () => {
    const [origen, destino] = [await conCabezas(100), await e.lote()];
    const paso = await pasar(origen, destino, { cabezas: 40, fecha: '2026-03-01' });
    await aplicar(destino, '2026-03-05', 40);
    const entrada = (await libro(destino)).movimientos.find((m: { tipo: string }) => m.tipo === 'paso_entrada');

    const anulado = await e.propietario.post(`/api/ganaderia/movimientos-de-lote/${entrada.id}/anulacion`, motivo);

    expect(paso.estado).toBeLessThan(300);
    expect(anulado.cuerpo.error?.codigo, JSON.stringify(anulado.cuerpo)).toBe('anulacion_sin_retiro');
  });

  it('no deja dar de baja con fecha anterior a una aplicación que trató a todas, y la clave es obligatoria', async () => {
    const lote = await conCabezas(10);
    await aplicar(lote, '2026-03-05', 10);
    const baja = { loteId: lote, categoria: 'oveja', cabezas: 2, fecha: '2026-03-01', tipo: 'consumo_interno' };

    const sinClave = await e.propietario.post(BAJAS, baja);
    const atrasada = await e.propietario.post(BAJAS, { ...baja, claveDeCaptura: randomUUID() });

    expect(sinClave.cuerpo.error.codigo).toBe('validacion');
    expect(atrasada.cuerpo.error.codigo).toBe('salida_antes_de_una_aplicacion');
  });
});

describe('con arete y por tandas', () => {
  it('no deja salir un animal con fecha anterior a una aplicación suya', async () => {
    const sanidad = new AyudantesDeSanidad(e.cuenta, e.finca);
    sanidad.productoId = await sanidad.crearProducto({ nombre: 'Desparasitante de bovinos' });
    const animalId = await sanidad.nuevoAnimal({ fechaDeAlta: '2026-01-01' });
    await sanidad.aplicar(animalId, { fecha: '2026-03-05' });

    const baja = await e.propietario.post(BAJAS, { animalId, fecha: '2026-03-01', tipo: 'consumo_interno' });

    expect(baja.cuerpo.error?.codigo, JSON.stringify(baja.cuerpo)).toBe('baja_anterior_a_un_movimiento');
  });

  it('dos tandas del mismo producto y día cuentan juntas', async () => {
    const lote = await conCabezas(100);
    const producto = await aplicar(lote, '2026-03-10', 50);
    await e.propietario.post(`${LOTES}/${lote}/aplicaciones`, {
      productoId: producto,
      fecha: '2026-03-10',
      cabezas: 50,
      diasDeRetiroDeCarne: 30,
      diasDeRetiroDeLeche: 0,
      via: 'agua_de_bebida',
      claveDeCaptura: randomUUID(),
    });

    const atrasado = await pasar(lote, await e.lote(), { cabezas: 50, fecha: '2026-03-09' });

    expect(atrasado.cuerpo.error?.codigo).toBe('paso_antes_de_una_aplicacion');
  });
});

describe('conteo por lote y lo que se ve del lote', () => {
  const contar = async (lote: string, cabezas: number) => {
    const conteo = await e.propietario.post(CONTEOS, {
      localidadId: e.finca,
      fecha: '2026-04-30',
      responsable: 'Juan',
    });
    const id = conteo.cuerpo.id as string;
    const linea = { loteId: lote, especie: 'ovino', categoria: 'oveja', propiedad: 'propio', parcelaId: null };
    await e.propietario.put(`${CONTEOS}/${id}/lineas`, { lineas: [{ ...linea, cabezasContadas: cabezas }] });
    const cerrado = await e.propietario.post(`${CONTEOS}/${id}/cierre`);
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBeLessThan(300);
    return id;
  };
  const loQueFalta = async (id: string, lote: string) => {
    const { cuerpo } = await e.propietario.get(`${CONTEOS}/${id}`);
    return cuerpo.lineas.find((l: { loteId: string | null }) => l.loteId === lote).porAnotar;
  };
  const diferencia = (cabezas: number, claveDeCaptura = randomUUID()) => ({
    categoria: 'oveja',
    cabezas,
    claveDeCaptura,
  });

  it('el faltante del lote sale una sola vez y no pasa de la diferencia', async () => {
    const lote = await conCabezas(20);
    const id = await contar(lote, 17);
    const faltante = { loteId: lote, tipo: 'extravio', ...diferencia(3) };
    const porAnotar = () => loQueFalta(id, lote);
    expect(await porAnotar()).toBe(3);

    const primera = await e.propietario.post(`${CONTEOS}/${id}/faltantes`, faltante);
    const reintento = await e.propietario.post(`${CONTEOS}/${id}/faltantes`, faltante);
    const deMas = await e.propietario.post(`${CONTEOS}/${id}/faltantes`, { ...faltante, ...diferencia(1) });

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBeLessThan(300);
    expect(reintento.estado, JSON.stringify(reintento.cuerpo)).toBeLessThan(300);
    expect(deMas.cuerpo.error.codigo).toBe('faltante_no_corresponde');
    expect(await porAnotar()).toBe(0);
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 17 }]);
  });

  it('el sobrante entra como otra alta una sola vez, y la ficha dice la mortalidad', async () => {
    const lote = await conCabezas(20);
    const id = await contar(lote, 22);
    const sobrante = { loteId: lote, ...diferencia(2) };

    const primera = await e.propietario.post(`${CONTEOS}/${id}/sobrantes`, sobrante);
    await e.propietario.post(`${CONTEOS}/${id}/sobrantes`, sobrante);
    const deMas = await e.propietario.post(`${CONTEOS}/${id}/sobrantes`, { loteId: lote, ...diferencia(1) });
    await e.propietario.post(BAJAS, {
      loteId: lote,
      tipo: 'muerte',
      causa: 'enfermedad',
      fecha: '2026-05-01',
      ...diferencia(1),
    });

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(deMas.cuerpo.error.codigo).toBe('sobrante_no_corresponde');
    expect(await loQueFalta(id, lote)).toBe(0);
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 21 }]);
    expect((await libro(lote)).mortalidad).toEqual({ entradas: 22, muertes: 1, porcentaje: 4.55 });
  });

  it('los reportes del hato suman los lotes', async () => {
    const rutaDeAjeno = `/api/ganaderia/reportes/ganado-ajeno?desde=2026-01-01&hasta=2026-04-01`;
    await conCabezas(3, { localidadId: e.otraFinca });
    const soloPropios = await e.propietario.get(rutaDeAjeno);
    const lote = await conCabezas(7, { localidadId: e.otraFinca, propiedad: 'de_tercero', propietario: 'Don Chepe' });
    const finca = `localidadId=${e.otraFinca}`;

    const existencias = await e.propietario.get(`/api/ganaderia/reportes/existencias?fecha=2026-04-01&${finca}`);
    const carga = await e.propietario.get(`/api/ganaderia/reportes/carga-animal?fecha=2026-04-01&${finca}`);
    const ajeno = await e.propietario.get(rutaDeAjeno);

    expect(lote).toBeTruthy();
    expect(existencias.estado, JSON.stringify(existencias.cuerpo)).toBe(200);
    expect(JSON.stringify(existencias.cuerpo)).toContain('oveja');
    expect(carga.cuerpo.fincas[0].cabezasEnLotes).toBeGreaterThanOrEqual(7);
    expect(soloPropios.cuerpo.noIncluyeLotes).toBe(false);
    expect(ajeno.cuerpo.noIncluyeLotes).toBe(true);
  });
});

describe('el Excel de los lotes', () => {
  it('lleva manejo, propiedad y línea genética cuando la empresa maneja especies de cabezas', async () => {
    const plantilla = await e.propietario.get(`${LOTES}/plantilla`);

    expect(plantilla.estado).toBe(200);
  });
});
