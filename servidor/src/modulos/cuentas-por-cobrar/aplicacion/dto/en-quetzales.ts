import { deCentavos } from '../../../core/compartido/dominio/centavos.js';

type SinSufijo<K> = K extends `${infer Nombre}Centavos` ? Nombre : K;

/** Un reporte como viaja en la API: cada campo `...Centavos` pasa a texto en quetzales y pierde el sufijo. */
export type EnQuetzales<T> = T extends readonly (infer E)[]
  ? EnQuetzales<E>[]
  : T extends object
    ? { [K in keyof T as SinSufijo<K>]: K extends `${string}Centavos` ? EnTexto<T[K]> : EnQuetzales<T[K]> }
    : T;

/** Lo que no se calculó (`null`) sigue sin calcularse: no es lo mismo que Q0.00. */
type EnTexto<T> = T extends readonly number[] ? string[] : T extends number ? string : T;

const aTexto = (valor: unknown): unknown => {
  if (Array.isArray(valor)) return valor.map((monto: number) => deCentavos(monto));
  return valor === null || valor === undefined ? valor : deCentavos(valor as number);
};

/** Convierte de centavos a texto todo lo que un reporte calculó, sin repetir cada campo a mano. */
export function enQuetzales<T>(valor: T): EnQuetzales<T> {
  if (Array.isArray(valor)) return valor.map((elemento) => enQuetzales(elemento)) as EnQuetzales<T>;
  if (valor === null || typeof valor !== 'object') return valor as EnQuetzales<T>;
  const entradas = Object.entries(valor).map(([clave, dato]) =>
    clave.endsWith('Centavos') ? [clave.slice(0, -'Centavos'.length), aTexto(dato)] : [clave, enQuetzales(dato)],
  );
  return Object.fromEntries(entradas) as EnQuetzales<T>;
}
