import { CATALOGO_DE_ESPECIES } from './especies.js';
import { DestinosDeLecheNoCuadran, EntregasNoCuadran, EspecieNoOrdena, LecheInvalida } from './errores-de-leche.js';
import { aCentilitros, deCentilitros } from './litros.js';
import type { DatosDeOrdeno, EntregaDeLeche } from './ordeno.js';

const MAXIMO_DE_HEMBRAS = 32767;

/** Cada destino del ordeño, con su nombre para los mensajes. */
const DESTINOS = [
  ['litrosEntregados', 'Entregada'],
  ['litrosATerneros', 'A terneros'],
  ['litrosConsumoInterno', 'Consumo interno'],
  ['litrosDescartados', 'Descartada'],
  ['litrosMerma', 'Merma'],
] as const;

function exigirLargo(texto: string | null, { campo, maximo }: { campo: string; maximo: number }): string | null {
  const limpio = texto?.trim() || null;
  if (limpio !== null && limpio.length > maximo)
    throw new LecheInvalida(`"${campo}" lleva hasta ${maximo} caracteres.`);
  return limpio;
}

/**
 * Los destinos suman los litros totales (la merma es lo que falta) y los litros totales son mayores que cero.
 * @throws LecheInvalida si algún litro no es un número válido o el total es cero.
 * @throws DestinosDeLecheNoCuadran si la suma de destinos no es el total.
 */
function exigirDestinosQueCuadran(datos: DatosDeOrdeno): void {
  const total = aCentilitros(datos.litrosTotales, 'Litros totales');
  if (total <= 0) throw new LecheInvalida('Los litros totales deben ser mayores que cero.');
  const suma = DESTINOS.reduce((acumulado, [campo, nombre]) => acumulado + aCentilitros(datos[campo], nombre), 0);
  if (suma !== total)
    throw new DestinosDeLecheNoCuadran(
      `Los destinos suman ${deCentilitros(suma)} y los litros totales son ${deCentilitros(total)}: la merma es lo que falta.`,
    );
}

/** Una entrega: el comprador (por tercero o por nombre) y litros mayores que cero. */
function revisarEntrega(entrega: EntregaDeLeche): EntregaDeLeche {
  const comprador = exigirLargo(entrega.comprador, { campo: 'Comprador', maximo: 150 });
  if (comprador === null) throw new LecheInvalida('Cada entrega lleva el nombre del comprador.');
  if (aCentilitros(entrega.litros, 'Litros de la entrega') <= 0)
    throw new LecheInvalida('Los litros de cada entrega deben ser mayores que cero.');
  const referencia = exigirLargo(entrega.referencia, { campo: 'Referencia', maximo: 60 });
  return { ...entrega, comprador, litros: deCentilitros(aCentilitros(entrega.litros)), referencia };
}

/**
 * Las entregas por comprador suman los litros entregados del ordeño; sin litros entregados no hay entregas.
 * @throws EntregasNoCuadran si no suman lo mismo.
 */
function revisarEntregas(datos: DatosDeOrdeno): EntregaDeLeche[] {
  const entregas = datos.entregas.map(revisarEntrega);
  const suma = entregas.reduce((acumulado, entrega) => acumulado + aCentilitros(entrega.litros), 0);
  const entregada = aCentilitros(datos.litrosEntregados, 'Entregada');
  if (suma !== entregada)
    throw new EntregasNoCuadran(
      `Las entregas suman ${deCentilitros(suma)} y los litros entregados son ${deCentilitros(entregada)}.`,
    );
  return entregas;
}

/**
 * Revisa los datos de un ordeño y los devuelve normalizados (litros con dos decimales, textos recortados).
 * @throws LecheInvalida, EspecieNoOrdena, DestinosDeLecheNoCuadran o EntregasNoCuadran si no cumplen las reglas.
 */
export function revisarDatosDelOrdeno(datos: DatosDeOrdeno): DatosDeOrdeno {
  if (!CATALOGO_DE_ESPECIES[datos.especie].ordena)
    throw new EspecieNoOrdena(`La especie «${CATALOGO_DE_ESPECIES[datos.especie].nombre}» no se ordeña.`);
  const { hembrasOrdenadas: hembras } = datos;
  if (hembras !== null && (!Number.isInteger(hembras) || hembras < 0 || hembras > MAXIMO_DE_HEMBRAS))
    throw new LecheInvalida(`Las hembras ordeñadas van de 0 a ${MAXIMO_DE_HEMBRAS}.`);
  exigirDestinosQueCuadran(datos);
  const normalizados = Object.fromEntries(
    ['litrosTotales', ...DESTINOS.map(([campo]) => campo)].map((campo) => [
      campo,
      deCentilitros(aCentilitros(datos[campo as keyof DatosDeOrdeno] as string)),
    ]),
  );
  const observaciones = exigirLargo(datos.observaciones, { campo: 'Observaciones', maximo: 300 });
  return { ...datos, ...normalizados, observaciones, entregas: revisarEntregas(datos) };
}
