import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
const APLICACIONES = '/api/ganaderia/aplicaciones';
const ESPECIES = '/api/configuracion/ganaderia.especies.habilitadas';
let productoId: string;

beforeAll(async () => {
  await e.preparar('Huevos en retiro', 'duenohuevosretiro');
  e.publicarPermisos();
  const valor = ['bovino', 'ovino', 'porcino', 'ave'];
  expect((await entorno.soporte.put(ESPECIES, { nivel: 'empresa', valor })).estado).toBeLessThan(300);
  const creado = await e.propietario.post('/api/ganaderia/productos-sanitarios', {
    nombre: 'Antibiótico en el agua',
    tipo: 'antibiotico',
    diasDeRetiroDeLeche: 0,
    diasDeRetiroDeCarne: 0,
  });
  productoId = creado.cuerpo.id as string;
});

// El día de Guatemala, que es con el que el servidor revisa que la fecha no sea futura.
const hoy = new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);

/** El cuerpo que mandaba el cliente antes de los huevos; los cambios agregan lo nuevo. */
const aplicar = (loteId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(`${LOTES}/${loteId}/aplicaciones`, {
    fecha: hoy,
    productoId,
    cabezas: 10,
    diasDeRetiroDeCarne: 0,
    diasDeRetiroDeLeche: 0,
    via: 'agua_de_bebida',
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

async function conCabezas(especie: string, categoria: string, cabezas = 10): Promise<string> {
  const lote = await e.lote({ especie, finalidad: 'cria' });
  expect((await e.entrada(lote, { categoria, cabezas })).estado).toBe(201);
  return lote;
}

const huevosEnRetiro = async (loteId: string): Promise<string | null | undefined> => {
  const lista = (await e.propietario.get(`${APLICACIONES}/en-retiro`)).cuerpo as {
    loteId: string;
    retiroDeHuevosHasta: string | null;
  }[];
  return lista.find((fila) => fila.loteId === loteId)?.retiroDeHuevosHasta;
};

const sumar = (dias: number): string => new Date(Date.parse(hoy) + dias * 86_400_000).toISOString().slice(0, 10);

describe('a quién se le pide el retiro de huevos', () => {
  it('ovejas, cerdos y pollo de engorde se aplican como antes', async () => {
    const lotes = [
      await conCabezas('ovino', 'oveja'),
      await conCabezas('porcino', 'cerda'),
      await conCabezas('ave', 'pollo_de_engorde'),
    ];

    for (const lote of lotes) {
      const aplicada = await aplicar(lote);
      expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
      expect(aplicada.cuerpo.aplicacion).toMatchObject({ diasDeRetiroDeHuevos: null, retiroDeHuevosHasta: null });
    }
  });

  it('con pollitas es obligatorio, y 0 no es lo mismo que no contestar', async () => {
    const lote = await conCabezas('ave', 'pollita');

    const sinDias = await aplicar(lote);
    const conCero = await aplicar(lote, { diasDeRetiroDeHuevos: 0 });

    expect(sinDias.cuerpo.error.codigo).toBe('retiro_sin_confirmar');
    expect(conCero.cuerpo.aplicacion).toMatchObject({ diasDeRetiroDeHuevos: 0, retiroDeHuevosHasta: null });
    expect(await huevosEnRetiro(lote)).toBeUndefined();
  });
});

describe('la lista «En retiro» por clase', () => {
  it('un lote que solo está en retiro de huevos no sale al pedir carne ni leche', async () => {
    const lote = await conCabezas('ave', 'gallina');
    expect((await aplicar(lote, { diasDeRetiroDeHuevos: 5 })).estado).toBe(201);
    const lotesDe = async (consulta: string) =>
      ((await e.propietario.get(`${APLICACIONES}/en-retiro${consulta}`)).cuerpo as { loteId: string }[]).map(
        (fila) => fila.loteId,
      );

    expect(await lotesDe('')).toContain(lote);
    expect(await lotesDe('?clase=carne')).not.toContain(lote);
    expect(await lotesDe('?clase=leche')).not.toContain(lote);
  });
});

describe('el retiro de huevos viaja con las gallinas', () => {
  it('quien las recibe en un paso o en un traslado sigue en retiro', async () => {
    const origen = await conCabezas('ave', 'gallina', 30);
    const delPaso = await e.lote({ especie: 'ave', finalidad: 'cria' });
    const delTraslado = await e.lote({ especie: 'ave', finalidad: 'cria', localidadId: e.otraFinca });
    expect((await aplicar(origen, { cabezas: 30, diasDeRetiroDeHuevos: 7 })).estado).toBe(201);
    const comun = { fecha: hoy, claveDeCaptura: randomUUID() };

    const paso = await e.propietario.post(`${LOTES}/${origen}/pasos`, {
      ...comun,
      loteDestinoId: delPaso,
      categoria: 'gallina',
      cabezas: 10,
    });
    const traslado = await e.propietario.post('/api/ganaderia/traslados', {
      fecha: hoy,
      claveDeCaptura: randomUUID(),
      loteId: origen,
      localidadDeDestinoId: e.otraFinca,
      loteDeDestinoId: delTraslado,
      lineas: [{ categoria: 'gallina', cabezas: 10 }],
    });

    expect(paso.estado, JSON.stringify(paso.cuerpo)).toBe(201);
    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
    expect([await huevosEnRetiro(delPaso), await huevosEnRetiro(delTraslado)]).toEqual([sumar(7), sumar(7)]);
  });

  it('no se anota un retiro atrasado si las gallinas ya se pasaron sin él', async () => {
    const origen = await conCabezas('ave', 'gallina', 20);
    const destino = await e.lote({ especie: 'ave', finalidad: 'cria' });
    await e.propietario.post(`${LOTES}/${origen}/pasos`, {
      fecha: hoy,
      claveDeCaptura: randomUUID(),
      loteDestinoId: destino,
      categoria: 'gallina',
      cabezas: 10,
    });

    const atrasada = await aplicar(origen, { fecha: sumar(-1), diasDeRetiroDeHuevos: 5 });

    expect(atrasada.cuerpo.error.codigo).toBe('paso_sin_retiro');
  });
});

describe('corregir una aplicación con retiro de huevos', () => {
  it('no se elimina: se anula sin haber descargado inventario y el retiro deja de contar', async () => {
    const lote = await conCabezas('ave', 'gallina');
    const id = (await aplicar(lote, { diasDeRetiroDeHuevos: 3 })).cuerpo.aplicacion.id as string;
    expect(await huevosEnRetiro(lote)).toBe(sumar(3));

    const eliminada = await e.propietario.delete(`${APLICACIONES}/${id}`);
    const anulada = await e.propietario.post(`${APLICACIONES}/${id}/anulacion`, { motivo: 'Era otro galpón' });

    expect(eliminada.cuerpo.error.codigo).toBe('aplicacion_con_retiro_de_huevos');
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada' });
    expect(await huevosEnRetiro(lote)).toBeUndefined();
  });
});
