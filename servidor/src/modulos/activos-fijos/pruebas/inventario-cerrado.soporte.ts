import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { Activo } from '../dominio/activo.js';
import { Inventario } from '../dominio/inventario.js';
import { lineaPendiente, type ResultadoDeConteo } from '../dominio/linea-de-inventario.js';
import type { InventariosEnMemoria } from './dobles-de-inventarios.js';

/** Qué se halló de un activo en el inventario que arma la prueba. */
export interface HallazgoDePrueba {
  activo: Activo;
  resultado: Exclude<ResultadoDeConteo, 'pendiente'>;
  cantidadEncontrada?: number;
  localidadEncontradaId?: string;
}

/**
 * Un inventario ya cerrado, con lo hallado de cada activo tal como lo dejaría el conteo; la cantidad esperada es la que
 * tiene el activo hoy. Devuelve el id.
 */
export async function inventarioCerrado(
  inventarios: InventariosEnMemoria,
  hallazgos: readonly HallazgoDePrueba[],
): Promise<string> {
  const entrada = { empresaId: Identificador.desde<'Empresa'>(crypto.randomUUID()), numero: 1, anioDeNumero: 2027 };
  const inventario = Inventario.abrir(
    entrada,
    { localidadId: null, fechaDeInicio: '2027-06-01', participantes: 'Equipo de prueba', observaciones: null },
    '2027-06-15',
  );
  const inventarioId = inventario.id.valor;
  const lineas = hallazgos.map((h) => ({
    ...lineaPendiente({ inventarioId, activoId: h.activo.id.valor, cantidad: h.activo.instantanea().cantidad }),
    resultado: h.resultado,
    cantidadEncontrada: h.cantidadEncontrada ?? null,
    localidadEncontradaId: h.localidadEncontradaId ?? null,
    contadoEn: new Date(),
  }));
  inventario.cerrar({ usuarioId: crypto.randomUUID(), ahora: new Date() });
  await inventarios.agregar(inventario, lineas);
  return inventarioId;
}
