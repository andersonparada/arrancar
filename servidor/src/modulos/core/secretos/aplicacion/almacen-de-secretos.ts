import type { CifradorDeSecretos } from './puertos/cifrador-de-secretos.js';

/** Cuántos secretos se volvieron a cifrar y cuántos siguen con una llave que no es la actual. */
export interface ResultadoDelRecifrado {
  readonly recifrados: number;
  readonly faltan: number;
}

/** Un lugar de la base que guarda secretos cifrados; cada quien sabe leer y escribir los suyos. */
export interface AlmacenDeSecretos {
  /** Como se nombra en el registro, sin datos: `correo.contrasena`. */
  readonly nombre: string;
  recifrar(cifrador: CifradorDeSecretos): Promise<ResultadoDelRecifrado>;
}

/** Lo que quedó de cada almacén; `faltan` suma los que impiden quitar `CLAVE_SECRETOS_ANTERIOR`. */
export interface InformeDelRecifrado extends ResultadoDelRecifrado {
  readonly almacenesConFalla: readonly string[];
}

/** Todos los almacenes de secretos de la instalación. Quien guarde secretos nuevos se registra aquí. */
export class RegistroDeSecretos {
  private readonly almacenes: AlmacenDeSecretos[] = [];

  registrar(almacen: AlmacenDeSecretos): void {
    if (this.almacenes.some((otro) => otro.nombre === almacen.nombre)) return;
    this.almacenes.push(almacen);
  }

  /** Recifra con la llave actual todo lo registrado. Un almacén que falla no detiene a los demás. */
  async recifrarTodo(cifrador: CifradorDeSecretos): Promise<InformeDelRecifrado> {
    const informe = { recifrados: 0, faltan: 0, almacenesConFalla: [] as string[] };
    for (const almacen of this.almacenes) {
      try {
        const { recifrados, faltan } = await almacen.recifrar(cifrador);
        informe.recifrados += recifrados;
        informe.faltan += faltan;
      } catch {
        informe.almacenesConFalla.push(almacen.nombre);
      }
    }
    return informe;
  }
}
