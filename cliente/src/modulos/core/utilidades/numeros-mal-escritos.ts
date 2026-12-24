/**
 * Los campos de número a la vista, para que nada se guarde con uno mal escrito: cada campo dice qué le pasa (o `null`)
 * y el cliente de la API lo pregunta antes de enviar. Sin esto, «1,5» podía llegar como vacío o como cero.
 */
type Revision = () => string | null;

const revisiones = new Set<Revision>();

/** Anota un campo; devuelve cómo quitarlo cuando sale de la pantalla. */
export function anotarCampoDeNumero(revision: Revision): () => void {
  revisiones.add(revision);
  return () => void revisiones.delete(revision);
}

/** El aviso del primer campo mal escrito, o `null` si todos se entienden. */
export function primerNumeroMalEscrito(): string | null {
  for (const revision of revisiones) {
    const aviso = revision();
    if (aviso) return aviso;
  }
  return null;
}
