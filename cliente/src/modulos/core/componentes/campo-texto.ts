/** Lo que comparten `CampoTexto` y `CampoNumero`. */
export interface PropsDeCampo {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  requerido?: boolean;
  placeholder?: string;
  autocompletar?: string;
  soloLectura?: boolean;
  /** Para números: `any` acepta decimales; sin él, el navegador solo acepta enteros. */
  paso?: string;
  /** Teclado que ofrece el celular (p. ej. `decimal` para cantidades escritas como texto). */
  modoDeEntrada?: 'text' | 'decimal' | 'numeric' | 'search';
  /**
   * En un campo de número, lo que además debe cumplir lo escrito (sin signo, tantos decimales…): devuelve qué corregir.
   * Se ve bajo el campo y, mientras se vea, no se puede guardar.
   */
  revisar?: (escrito: string) => string | null;
}

export interface PropsDeCampoDeTexto extends PropsDeCampo {
  tipo?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'search' | 'date' | 'month';
  multilinea?: boolean;
  /** Desactiva la mayúscula automática y el corrector del teclado (usuarios, códigos). */
  sinCorreccion?: boolean;
  /** Para fechas: la última que deja elegir el navegador (`AAAA-MM-DD`). */
  maximo?: string;
  /** Tope de caracteres que deja escribir el navegador (el servidor lo valida igual). */
  longitudMaxima?: number;
  /** Con `contar`, el tope no corta lo escrito: se muestra «n de N caracteres» y el error si se pasa. */
  contar?: boolean;
}
