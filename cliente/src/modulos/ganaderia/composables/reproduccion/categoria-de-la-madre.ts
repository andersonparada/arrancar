import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiAnimales, type FichaDeAnimal } from '../../servicios/animales.api';
import { nombreDeCategoria } from '../animales/textos-de-animales';

/**
 * Tras el primer parto el servidor propone otra categoría para la madre (por ejemplo, «vaca»): se le pregunta al
 * operador, nunca se cambia en silencio. Sin permiso para editar animales solo se le avisa.
 */
export async function proponerCategoriaDeLaMadre(madreId: string, fecha: string, categoria: string): Promise<void> {
  const avisos = usarAvisos();
  const nombre = nombreDeCategoria(categoria);
  if (!usarSesion().puede('ganaderia.animales.editar')) {
    avisos.exito(`Falta pasar a la madre a «${nombre}»; pídalo a quien pueda editar animales.`);
    return;
  }
  try {
    const madre = await apiAnimales.obtener(madreId);
    if (!(await preguntar(madre, { fecha, nombre }))) return;
    const cambio = { categoria, proposito: madre.proposito, fecha, motivo: 'primer_parto' as const };
    await apiAnimales.reclasificar(madreId, cambio);
    avisos.exito(`La madre pasó a «${nombre}».`);
  } catch (error) {
    avisos.error(porQueNoCambio(error));
  }
}

/** El parto ya quedó guardado: con una fecha que la categoría de hoy no admite, se dice dónde cambiarla. */
function porQueNoCambio(error: unknown): string {
  if (error instanceof ErrorApi && error.codigo === 'fecha_anterior_a_la_vigente')
    return 'El parto quedó anotado. La categoría no se pudo cambiar con esa fecha; cámbiela en la ficha con una fecha posterior.';
  return error instanceof Error ? error.message : 'No se pudo cambiar la categoría de la madre.';
}

/** «SA-002 ya parió. ¿Pasarla de Novilla a Vaca?»: con el arete y la categoría de hoy, para no confundirse de animal. */
function preguntar(madre: FichaDeAnimal, { fecha, nombre }: { fecha: string; nombre: string }): Promise<boolean> {
  const actual = nombreDeCategoria(madre.categoria);
  const quien = madre.arete ?? madre.nombre ?? 'La madre';
  return usarAvisos().confirmar({
    titulo: `Pasarla a ${nombre}`,
    mensaje: `${quien} ya parió. ¿Pasarla de ${actual} a ${nombre}? El cambio queda en su historia desde el ${formatearFecha(fecha)}.`,
    textoConfirmar: `Sí, pasarla a ${nombre}`,
    textoCancelar: `Dejarla como ${actual}`,
  });
}
