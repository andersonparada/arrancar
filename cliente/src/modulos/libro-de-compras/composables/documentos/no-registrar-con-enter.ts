/** Enter en un campo de texto no registra: se registra con el botón, así un Enter de más no guarda a medias. */
export function alPresionarEnter(evento: KeyboardEvent): void {
  if (evento.target instanceof HTMLInputElement) evento.preventDefault();
}
