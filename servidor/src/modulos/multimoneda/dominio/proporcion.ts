/**
 * `valor × parte ÷ total` en enteros, redondeado desde la mitad (alejándose de cero), sin pasar por decimales de
 * `number`. Es el reparto proporcional de un valor en libros entre las liquidaciones de una partida: cuando la parte es
 * el total devuelve el valor completo, así una partida liquidada del todo no deja residuo de redondeo.
 */
export function proporcional(valor: number, parte: number, total: number): number {
  if (parte === total) return valor;
  const numerador = BigInt(valor) * BigInt(parte);
  const divisor = BigInt(total);
  const negativo = numerador < 0n !== divisor < 0n;
  const arriba = numerador < 0n ? -numerador : numerador;
  const abajo = divisor < 0n ? -divisor : divisor;
  const cociente = (arriba * 2n + abajo) / (abajo * 2n);
  return Number(negativo ? -cociente : cociente);
}
