/** El motivo de una salida admite 300 letras, igual que el del módulo que la ordena: si el rótulo no cabe, va solo. */
export function motivoRotulado(rotulo: string, motivo: string): string {
  const rotulado = `${rotulo}: ${motivo}`;
  return [...rotulado].length <= 300 ? rotulado : motivo;
}
