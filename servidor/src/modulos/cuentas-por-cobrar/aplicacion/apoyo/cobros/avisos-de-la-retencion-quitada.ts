const REGLA_DE_ISR = 'isr_opcional_simplificado';

/** Lo que conviene saber después de quitar una retención aplicada; sin plazos ni tasas, que son de ley. */
export function avisosDeLaRetencionQuitada(regla: string, mesDeclarado: boolean): string[] {
  const avisos: string[] = [];
  if (regla === REGLA_DE_ISR) {
    avisos.push(
      'Si el cliente no le va a retener, usted debe pagar ese ISR (con multa e intereses si ya venció). Anule la retención en Libro de ventas.',
    );
  }
  if (mesDeclarado) avisos.push('El mes de esta retención ya está declarado: antes de anularla, reábralo.');
  return avisos;
}
