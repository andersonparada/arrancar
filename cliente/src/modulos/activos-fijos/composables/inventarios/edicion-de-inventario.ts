import { anioConNumero } from '@/modulos/core/utilidades/numero-con-anio';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type {
  ConteoDeInventario,
  DatosDeInventario,
  EstadoDeInventario,
  InventarioResumen,
} from '../../servicios/inventarios.api';

export const ETIQUETAS_DE_ESTADO_DE_INVENTARIO: Record<EstadoDeInventario, string> = {
  en_curso: 'En curso',
  cerrado: 'Cerrado',
  anulado: 'Anulado',
};

/** Lo que se escribe al abrir un inventario. */
export interface EdicionDeInventario {
  abierta: boolean;
  /** `null` = toda la empresa. */
  localidadId: string | null;
  participantes: string;
  observaciones: string;
}

export const inventarioVacio = (): EdicionDeInventario => ({
  abierta: false,
  localidadId: null,
  participantes: '',
  observaciones: '',
});

/** Sin participantes no se abre: salen en el acta. */
export function erroresDeApertura(edicion: EdicionDeInventario): Record<string, string> {
  return edicion.participantes.trim()
    ? {}
    : { participantes: 'Escriba quiénes van a contar (por ejemplo: «Ana López y Pedro Ruiz»): salen en el acta.' };
}

export function datosDeInventario(edicion: EdicionDeInventario): DatosDeInventario {
  return {
    localidadId: edicion.localidadId,
    participantes: edicion.participantes.trim(),
    observaciones: textoONulo(edicion.observaciones),
  };
}

/** Lo que se confirma al cerrar. */
export interface EdicionDeCierre {
  abierta: boolean;
  confirmarPendientes: boolean;
}

export const cierreVacio = (): EdicionDeCierre => ({ abierta: false, confirmarPendientes: false });

/** Con activos sin contar, el cierre exige confirmar que quedan como no encontrados: así no se cierra por descuido. */
export function faltaConfirmarPendientes(edicion: EdicionDeCierre, conteo: ConteoDeInventario): Record<string, string> {
  if (conteo.pendientes === 0 || edicion.confirmarPendientes) return {};
  return {
    confirmarPendientes: `Marque la casilla para confirmar que los ${conteo.pendientes} activos sin contar quedan como no encontrados, o vuelva y cuéntelos.`,
  };
}

/** «Inventario 2027-0003», con el número como se imprime. */
export const tituloDeInventario = (inventario: Pick<InventarioResumen, 'numero' | 'anioDeNumero'>): string =>
  `Inventario ${anioConNumero(inventario.anioDeNumero, String(inventario.numero).padStart(4, '0'))}`;

export const dondeSeCuenta = (inventario: Pick<InventarioResumen, 'localidadNombre'>): string =>
  inventario.localidadNombre ?? 'Toda la empresa';

/** La línea de avance de una tarjeta: lo contado y lo que falta. */
export function resumenDeAvance(conteo: ConteoDeInventario): string {
  return `${conteo.esperados - conteo.pendientes} de ${conteo.esperados} contados`;
}

/** Los datos de una tarjeta de la lista. */
export function detallesDeLaTarjeta(inventario: InventarioResumen): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Dónde', valor: dondeSeCuenta(inventario) },
    { etiqueta: 'Inicio', valor: formatearFecha(inventario.fechaDeInicio) },
    { etiqueta: 'Participantes', valor: inventario.participantes },
  ];
  if (inventario.estado === 'en_curso')
    detalles.push({ etiqueta: 'Avance', valor: resumenDeAvance(inventario.conteo) });
  return detalles;
}

/** El mensaje al cerrar: lo que quedó y qué sigue. */
export function mensajeDeCierre(propuestas: number): string {
  return propuestas > 0
    ? `Inventario cerrado. Propone ${propuestas} acciones: revíselas abajo y confírmelas.`
    : 'Inventario cerrado. No hay nada más que hacer: todo coincide con la lista.';
}

/** Qué decir cuando la lista de la pantalla queda vacía: con búsqueda, que no hay coincidencias; si no, qué significa. */
export function textosDeListaVacia(contexto: {
  busqueda: string;
  vista: 'pendientes' | 'contadas' | 'todas';
  enCurso: boolean;
}): { titulo: string; descripcion: string } {
  const { busqueda, vista, enCurso } = contexto;
  if (busqueda.trim())
    return { titulo: 'Ningún activo coincide', descripcion: 'Pruebe con otro código o con parte de la descripción.' };
  if (vista === 'pendientes')
    return {
      titulo: enCurso ? 'No queda nada por contar' : 'No quedó nada sin contar',
      descripcion: enCurso ? 'Ya puede cerrar el inventario.' : 'Todos los activos de la lista se contaron.',
    };
  if (vista === 'contadas')
    return { titulo: 'Todavía no se contó nada', descripcion: 'Escanee un activo para empezar.' };
  return { titulo: 'La lista está vacía', descripcion: 'No había activos en ese lugar al abrir el inventario.' };
}
