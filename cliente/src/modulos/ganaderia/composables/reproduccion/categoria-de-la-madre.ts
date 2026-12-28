import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiAnimales } from '../../servicios/animales.api';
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
  const confirmado = await avisos.confirmar({
    titulo: `Pasar a la madre a «${nombre}»`,
    mensaje: `Es su primer parto. ¿Cambiar su categoría a «${nombre}» desde el ${formatearFecha(fecha)}? Queda en su historia.`,
    textoConfirmar: `Pasar a ${nombre}`,
  });
  if (!confirmado) return;
  try {
    const ficha = await apiAnimales.obtener(madreId);
    const cambio = { categoria, proposito: ficha.proposito, fecha, motivo: 'primer_parto' as const };
    await apiAnimales.reclasificar(madreId, cambio);
    avisos.exito(`La madre pasó a «${nombre}».`);
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo cambiar la categoría de la madre.');
  }
}
