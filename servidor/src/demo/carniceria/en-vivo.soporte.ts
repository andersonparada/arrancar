/** Lo que la hoja manda hacer en vivo, por las mismas rutas que las pantallas y con sus cifras. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { ClienteDeDemo } from '../cliente.js';
import { lotesAnotados } from '../lotes-anotados.js';
import { COSTOS_DEL_CHICHARRON, COSTOS_DEL_DESPIECE, MERMA_EN_VIVO } from './comprobar.js';
import {
  CATEGORIAS,
  codigos,
  DESPIECES,
  FALTA_EN_VIVO,
  FIADO_EN_VIVO,
  MOLIDA_DANADA,
  precioDe,
  VENTA_DE_CHICHARRON,
  type ClaveDeReceta,
} from './datos.js';
import { librasDeUnMonto } from './dinero.js';
import { contar } from './hechos.js';
import type { ActoresDeLaCarniceria } from './quien.js';

const VENTAS = '/api/cuentas-por-cobrar';

interface Anotada {
  orden: { perdidas: { ajusteId: string }[] };
}

interface Registro {
  id: string;
  nombre: string;
  codigo: string;
}

const porCodigo = async (cliente: ClienteDeDemo): Promise<Map<string, string>> => {
  const articulos = await cliente.get<Registro[]>('/api/inventarios/articulos');
  return new Map(articulos.map(({ codigo, id }) => [codigo, id]));
};

/** Nada de lo que recibe quien corta trae dinero. */
function sinDinero(respuesta: unknown): void {
  expect(JSON.stringify(respuesta)).not.toMatch(/"(costo|costoTotal|precio|precioDeReferencia|monto)":"?[0-9]/);
}

/** Quien corta anota el despiece, con lo que le ofrece «Hice un lote». */
async function despiezar({ corte, dueno }: ActoresDeLaCarniceria, clave: ClaveDeReceta, dia: string): Promise<Anotada> {
  const ofrecido = await corte.get<{ recetas: Registro[]; bodegas: Registro[] }>('/api/produccion/ordenes/para-anotar');
  const { nombre, materia, tanda, sale } = DESPIECES[clave];
  const recetaId = ofrecido.recetas.find((receta) => receta.nombre === nombre)!.id;
  sinDinero(await corte.get(`/api/produccion/ordenes/propuesta?recetaId=${recetaId}&fecha=${dia}`));
  const ficha = await dueno.get<{ versiones: { renglones: { id: string }[] }[] }>(
    `/api/produccion/recetas/${recetaId}`,
  );
  const ids = await porCodigo(dueno);
  const bodegaId = ofrecido.bodegas[0]!.id;
  const anotada = await corte.post<Anotada>('/api/produccion/ordenes', {
    ...{ claveDeCaptura: randomUUID(), recetaId, fecha: dia },
    ...{ bodegaDeInsumosId: bodegaId, bodegaDeProductoId: bodegaId },
    consumos: [{ renglonId: ficha.versiones[0]!.renglones[0]!.id, articuloId: ids.get(materia), usada: String(tanda) }],
    productos: codigos(sale).map((codigo) => {
      const danada = codigo === 'MOLIDA' ? MOLIDA_DANADA : 0;
      const dano = danada ? { cantidadDanada: String(danada), causaDelDanado: 'caso_fortuito' } : {};
      return { articuloId: ids.get(codigo), cantidadBuena: String(sale[codigo]! - danada), ...dano };
    }),
  });
  sinDinero(anotada);
  return anotada;
}

/** La cajera abre su turno y vende «deme Q25 de chicharrón». */
async function venderPorMonto(cajera: ClienteDeDemo, dueno: ClienteDeDemo): Promise<void> {
  const cajas = await cajera.get<Registro[]>(`${VENTAS}/cajas`);
  const cajaId = cajas.find((caja) => caja.nombre === 'Caja de la carnicería')!.id;
  await cajera.post(`${VENTAS}/turnos`, { cajaId, fondoInicial: '100.00' });
  const productos = await dueno.get<Registro[]>(`${VENTAS}/productos`);
  const formas = await cajera.get<Registro[]>(`${VENTAS}/formas`);
  const medios = await cajera.get<{ id: string; claveDeSistema: string | null }[]>(`${VENTAS}/medios-de-pago`);
  const monto = (VENTA_DE_CHICHARRON / 100).toFixed(2);
  const cantidad = String(librasDeUnMonto(VENTA_DE_CHICHARRON, precioDe('CHICHARRON')));
  const venta = await cajera.post<{ total: string }>(`${VENTAS}/ventas`, {
    ...{ cajaId, formaId: formas.find((forma) => forma.nombre === 'Mostrador')!.id, condicion: 'contado' },
    ...{ claveDeIdempotencia: randomUUID(), clienteId: null, motivoDeControl: 'pendiente_de_fel' },
    lineas: [{ productoId: productos.find((p) => p.codigo === 'CHICHARRON')!.id, cantidad, monto }],
    pagos: [{ medioId: medios.find((m) => m.claveDeSistema === 'efectivo')!.id, monto }],
  });
  expect(venta.total).toBe(monto);
}

/** La cajera fía dentro del límite del comedor; pasado el límite, la venta pide que otra persona la autorice. */
async function fiar(cajera: ClienteDeDemo, dueno: ClienteDeDemo): Promise<void> {
  const cajas = await cajera.get<Registro[]>(`${VENTAS}/cajas`);
  const cajaId = cajas.find((caja) => caja.nombre === 'Caja de la carnicería')!.id;
  const formas = await cajera.get<Registro[]>(`${VENTAS}/formas`);
  const productos = await dueno.get<Registro[]>(`${VENTAS}/productos`);
  const terceros = await dueno.get<{ nombreMostrar: string; cliente: { id: string } | null }[]>('/api/terceros');
  const clienteId = terceros.find(({ nombreMostrar }) => nombreMostrar.startsWith('Fonda Madrugada'))!.cliente!.id;
  const vender = (centavos: number) => {
    const monto = (centavos / 100).toFixed(2);
    return cajera.post<{ total: string }>(`${VENTAS}/ventas`, {
      ...{ cajaId, formaId: formas.find((forma) => forma.nombre === 'Mostrador')!.id, condicion: 'credito' },
      ...{ claveDeIdempotencia: randomUUID(), clienteId, motivoDeControl: 'pendiente_de_fel', pagos: [] },
      lineas: [
        {
          productoId: productos.find((p) => p.codigo === 'CHICHARRON')!.id,
          cantidad: String(librasDeUnMonto(centavos, precioDe('CHICHARRON'))),
          monto,
        },
      ],
    });
  };
  expect((await vender(FIADO_EN_VIVO.cabe)).total).toBe((FIADO_EN_VIVO.cabe / 100).toFixed(2));
  await expect(vender(FIADO_EN_VIVO.pasa)).rejects.toThrow('limite_de_credito_excedido');
}

/** La cajera cuenta los cortes de res con una libra menos de molida, y el dueño aprueba. */
async function contarLaVitrina(actores: ActoresDeLaCarniceria, dia: string): Promise<void> {
  const { dueno } = actores;
  const categorias = await dueno.get<Registro[]>('/api/inventarios/categorias');
  const bodegas = await dueno.get<Registro[]>('/api/inventarios/bodegas');
  const ajusteId = await contar(
    { actores, bodegaId: bodegas[0]!.id },
    {
      ...{ fecha: dia, falta: FALTA_EN_VIVO, articuloId: (await porCodigo(dueno)).get('MOLIDA')! },
      categoriaId: categorias.find((categoria) => categoria.nombre === CATEGORIAS.res)!.id,
    },
  );
  const { lineas } = await dueno.get<{ lineas: { causa: string; cantidad: string }[] }>(
    `/api/inventarios/ajustes/${ajusteId}`,
  );
  const separado = Object.fromEntries(lineas.map(({ causa, cantidad }) => [causa, Number(cantidad)]));
  expect(separado).toEqual(MERMA_EN_VIVO);
}

export async function hacerEnVivo(actores: ActoresDeLaCarniceria, dia: string): Promise<void> {
  const { dueno, corte, cajera } = actores;
  // La dueña de la cuenta no interviene: cada quien entra solo a la carnicería.
  const { orden } = await despiezar(actores, 'res', dia);
  await dueno.post(`/api/inventarios/ajustes/${orden.perdidas[0]!.ajusteId}/aprobar`, { motivo: 'Se cayó al piso' });
  expect((await lotesAnotados(dueno)).at(-1)!.costos).toEqual(COSTOS_DEL_DESPIECE.res);
  sinDinero(await corte.get('/api/produccion/ordenes'));
  await despiezar(actores, 'chicharron', dia);
  expect((await lotesAnotados(dueno)).map(({ costos }) => costos)).toContainEqual(COSTOS_DEL_CHICHARRON);
  await venderPorMonto(cajera, dueno);
  await fiar(cajera, dueno);
  await contarLaVitrina(actores, dia);
}
