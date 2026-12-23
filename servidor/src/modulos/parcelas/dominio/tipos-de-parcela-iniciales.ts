/** Los tipos de parcela con que arranca cada empresa, en el orden en que se ofrecen; la empresa los cambia. */
export const TIPOS_DE_PARCELA_INICIALES: readonly string[] = [
  'Lote',
  'Parcela',
  'Tablón',
  'Cuadro',
  'Sección',
  'Pante',
  'Potrero',
  'Bosque',
];

const lugarDe = (nombre: string): number => {
  const lugar = TIPOS_DE_PARCELA_INICIALES.indexOf(nombre);
  return lugar === -1 ? TIPOS_DE_PARCELA_INICIALES.length : lugar;
};

/** Primero los sugeridos, en su orden; los que la empresa agregó van después, como venían (por nombre). */
export const enOrdenSugerido = <Tipo extends { nombre: string }>(tipos: readonly Tipo[]): Tipo[] =>
  [...tipos].sort((a, b) => lugarDe(a.nombre) - lugarDe(b.nombre));
