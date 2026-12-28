/** Una subida por partes empezada en el destino. */
export interface SubidaPorPartes {
  clave: string;
  id: string;
}

/**
 * Lo único que se le pide al destino para subir: agregar. Ni leer, ni listar, ni borrar, para que la credencial del
 * servidor no tenga que poder hacerlo. Cada método devuelve la etiqueta (ETag) sin comillas y falla con `FalloDeSubida`.
 */
export interface AlmacenDeObjetos {
  subir(clave: string, datos: Buffer): Promise<string>;
  empezar(clave: string): Promise<SubidaPorPartes>;
  subirParte(subida: SubidaPorPartes, numero: number, datos: Buffer): Promise<string>;
  completar(subida: SubidaPorPartes, etiquetas: string[]): Promise<string>;
}

export interface ObjetoDelDestino {
  clave: string;
  bytes: number;
}

/** Para recuperar, con otra credencial que sí lea. */
export interface AlmacenParaLeer {
  listar(prefijo: string): Promise<ObjetoDelDestino[]>;
  /** El contenido desde el byte `desde`, para seguir una descarga cortada. */
  leer(clave: string, desde: number): Promise<AsyncIterable<Uint8Array>>;
}
