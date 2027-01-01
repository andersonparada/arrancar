/** Lo que la hoja manda hacer en vivo, por las mismas rutas que las pantallas, con sus cifras. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { ClienteDeDemo } from '../cliente.js';
import { entrarEn } from '../comunes.js';
import { COSTOS_CON_FLETE, COSTOS_DEL_CASO_F } from './comprobar.js';
import { CASO_F, EMPRESA_DE_LA_QUESERIA, FLETE, QUESO_DANADO, RECETA, VENTA_POR_MONTO } from './datos.js';
import { articulosDeLaQueseria, tinasAnotadas } from './lecturas.js';
import { lotesPorVencer, type LoteConExistencia } from './lotes.js';

const VENTAS = '/api/cuentas-por-cobrar';

interface Anotada {
  orden: { perdidas: { ajusteId: string }[] };
}

async function laTina(duena: ClienteDeDemo, fecha: string): Promise<void> {
  const ids = new Map([...(await articulosDeLaQueseria(duena))].map(([id, codigo]) => [codigo, id]));
  const recetas = await duena.get<{ id: string; nombre: string }[]>('/api/produccion/recetas');
  const recetaId = recetas.find(({ nombre }) => nombre === RECETA)!.id;
  const ficha = await duena.get<{ versiones: { renglones: { id: string }[] }[] }>(
    `/api/produccion/recetas/${recetaId}`,
  );
  const bodegas = await duena.get<{ id: string }[]>('/api/inventarios/bodegas');
  const bodegaId = bodegas[0]!.id;
  const { orden } = await duena.post<Anotada>('/api/produccion/ordenes', {
    ...{ claveDeCaptura: randomUUID(), recetaId, fecha, bodegaDeInsumosId: bodegaId, bodegaDeProductoId: bodegaId },
    consumos: [{ renglonId: ficha.versiones[0]!.renglones[0]!.id, articuloId: ids.get('LECHE'), usada: '100' }],
    productos: [
      {
        ...{ articuloId: ids.get('QUESO'), cantidadBuena: String(CASO_F.QUESO - QUESO_DANADO) },
        ...{ cantidadDanada: String(QUESO_DANADO), causaDelDanado: 'caso_fortuito' },
      },
      { articuloId: ids.get('CREMA'), cantidadBuena: String(CASO_F.CREMA) },
      { articuloId: ids.get('SUERO'), cantidadBuena: String(CASO_F.SUERO) },
    ],
  });
  await duena.post(`/api/inventarios/ajustes/${orden.perdidas[0]!.ajusteId}/aprobar`, { motivo: 'Se cayó al piso' });
}

async function laVentaPorMonto(duena: ClienteDeDemo): Promise<void> {
  const cajas = await duena.get<{ id: string; nombre: string }[]>(`${VENTAS}/cajas`);
  const cajaId = cajas.find(({ nombre }) => nombre === 'Caja de la quesería')!.id;
  await duena.post(`${VENTAS}/turnos`, { cajaId, fondoInicial: '100.00' });
  const productos = await duena.get<{ id: string; codigo: string; articuloId: string }[]>(`${VENTAS}/productos`);
  const queso = productos.find(({ codigo }) => codigo === 'QUESO')!;
  const { articulos } = await duena.get<{ articulos: { articuloId: string; lotes: LoteConExistencia[] }[] }>(
    `${VENTAS}/mostrador/${cajaId}/existencias`,
  );
  const lotes = lotesPorVencer(articulos.find((a) => a.articuloId === queso.articuloId)!.lotes, 1.1364);
  const formas = await duena.get<{ id: string; nombre: string }[]>(`${VENTAS}/formas`);
  const medios = await duena.get<{ id: string; claveDeSistema: string | null }[]>(`${VENTAS}/medios-de-pago`);
  const monto = (VENTA_POR_MONTO / 100).toFixed(2);
  const venta = await duena.post<{ total: string }>(`${VENTAS}/ventas`, {
    ...{ cajaId, formaId: formas.find(({ nombre }) => nombre === 'Mostrador')!.id, condicion: 'contado' },
    ...{ claveDeIdempotencia: randomUUID(), clienteId: null, motivoDeControl: 'pendiente_de_fel' },
    lineas: [{ productoId: queso.id, cantidad: '1.1364', monto, lotes }],
    pagos: [{ medioId: medios.find((m) => m.claveDeSistema === 'efectivo')!.id, monto }],
  });
  expect(venta.total).toBe('25.00');
}

async function elFlete(duena: ClienteDeDemo, fecha: string): Promise<void> {
  const ruta = `/api/inventarios/documentos?clase=recepcion_de_compra&estado=vigente&desde=${fecha}`;
  const [recepcion] = await duena.get<{ renglones: { movimientoId: string }[] }[]>(ruta);
  await duena.post('/api/inventarios/costos-adicionales', {
    ...{ fecha, soporte: 'Recibo del fletero', monto: (FLETE / 100).toFixed(2), base: 'valor', lineaId: null },
    entradas: [{ movimientoDeEntradaId: recepcion!.renglones[0]!.movimientoId, parte: null }],
  });
  await duena.post('/api/produccion/costos/poner-al-dia');
}

export async function hacerEnVivo(duena: ClienteDeDemo, dia: string): Promise<void> {
  await entrarEn(duena, EMPRESA_DE_LA_QUESERIA);
  await laTina(duena, dia);
  expect((await tinasAnotadas(duena)).at(-1)!.costos).toEqual(COSTOS_DEL_CASO_F);
  await laVentaPorMonto(duena);
  await elFlete(duena, dia);
  expect((await tinasAnotadas(duena)).at(-1)!.costos).toEqual(COSTOS_CON_FLETE);
}
