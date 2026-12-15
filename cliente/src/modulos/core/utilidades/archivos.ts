import type { ArchivoDescargado } from '../servicios/cliente-http';

/** Hace que el navegador guarde el archivo, como si se hubiera tocado un enlace de descarga. */
export function guardarArchivo({ contenido, nombre }: ArchivoDescargado): void {
  const direccion = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = direccion;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(direccion);
}

const SEGUNDOS_ANTES_DE_SOLTAR_EL_ARCHIVO = 60;

/**
 * Abre el archivo (un PDF) en otra pestaña para verlo o imprimirlo. Si el navegador bloquea la pestaña nueva, lo
 * guarda como descarga para que el usuario no se quede sin él.
 */
export function abrirArchivo(archivo: ArchivoDescargado): void {
  const direccion = URL.createObjectURL(archivo.contenido);
  const pestana = window.open(direccion, '_blank');
  if (pestana) {
    setTimeout(() => URL.revokeObjectURL(direccion), SEGUNDOS_ANTES_DE_SOLTAR_EL_ARCHIVO * 1000);
    return;
  }
  URL.revokeObjectURL(direccion);
  guardarArchivo(archivo);
}
