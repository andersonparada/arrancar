/** Cómo se lee lo que pasó entre la venta y lo que se le hizo: «25 min», «3 h 5 min», «2 días 4 h». */
export function tiempoTranscurrido(segundos: number): string {
  const minutos = Math.floor(Math.max(segundos, 0) / 60);
  if (minutos < 1) return 'menos de 1 min';
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `${horas} h ${minutos % 60} min`;
  const dias = Math.floor(horas / 24);
  return `${dias} ${dias === 1 ? 'día' : 'días'} ${horas % 24} h`;
}
