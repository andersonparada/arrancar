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

/** Manda el PDF a la impresora sin salir de la pantalla; donde el navegador no lo permite, lo abre. */
export function imprimirArchivo(archivo: ArchivoDescargado): void {
  const direccion = URL.createObjectURL(archivo.contenido);
  const marco = document.createElement('iframe');
  marco.hidden = true;
  marco.title = archivo.nombre;
  marco.onload = () => {
    try {
      marco.contentWindow!.print();
    } catch {
      abrirArchivo(archivo);
    }
  };
  marco.src = direccion;
  document.body.append(marco);
  setTimeout(() => {
    marco.remove();
    URL.revokeObjectURL(direccion);
  }, SEGUNDOS_ANTES_DE_SOLTAR_EL_ARCHIVO * 1000);
}

/** Abre el menú de compartir del teléfono con el archivo; donde no existe, lo guarda para mandarlo desde ahí. */
export async function compartirArchivo(archivo: ArchivoDescargado): Promise<void> {
  const adjunto = new File([archivo.contenido], archivo.nombre, { type: archivo.contenido.type });
  if (!navigator.canShare?.({ files: [adjunto] })) return guardarArchivo(archivo);
  try {
    await navigator.share({ files: [adjunto], title: archivo.nombre });
  } catch (error) {
    // Cerrar el menú sin elegir no es un fallo.
    if ((error as Error).name !== 'AbortError') guardarArchivo(archivo);
  }
}
