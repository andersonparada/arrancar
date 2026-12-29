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

/** El servidor no mandó el PDF sino su mensaje de error. */
const esUnError = (marco: HTMLIFrameElement): boolean => marco.contentDocument?.contentType === 'application/json';

/**
 * Manda a la impresora el PDF de una dirección de la propia app (con `Content-Disposition: inline`) sin salir de la
 * pantalla; donde el navegador no lo permite, lo abre en otra pestaña. No sirve una dirección `blob:`: la política de
 * contenido de la app no la deja cargar en un marco.
 */
export function imprimirDesde(direccion: string, alFallar: () => void): void {
  const marco = document.createElement('iframe');
  // Fuera de la vista pero no `display: none`: así el visor de PDF sí lo carga.
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  marco.title = 'Impresión';
  marco.onload = () => {
    if (esUnError(marco)) return alFallar();
    try {
      marco.contentWindow!.print();
    } catch {
      window.open(direccion, '_blank');
    }
  };
  marco.src = direccion;
  document.body.append(marco);
  setTimeout(() => marco.remove(), SEGUNDOS_ANTES_DE_SOLTAR_EL_ARCHIVO * 1000);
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
