import type { FormaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';
import { nombreDe, type DiaEnEdicion, type TarjetaEnEdicion } from './edicion-del-dia';
import { comoNumero } from './numeros-del-dia';
import type { Formas } from './reglas-del-dia';
import { diaCorto, enPlural } from './textos-del-dia';

/** Una cantidad que se sale de lo normal: se pregunta una vez y no impide guardar. */
export interface CantidadRara {
  /** Cambia con la cantidad: al escribir otra se vuelve a preguntar. */
  llave: string;
  texto: string;
  clave: number;
  /** La persona de la casilla; sin ella es el total del grupo. */
  ref?: string;
}

/** Cuántas veces sobre lo mayor de antes, o sobre la mediana del grupo, se vuelve rara. */
const VECES_DE_LA_HISTORIA = 3;
const VECES_DE_LA_MEDIANA = 5;
/** Con menos cantidades, la mediana del grupo no dice nada. */
const MINIMO_PARA_LA_MEDIANA = 3;

const conMiles = (numero: number) => numero.toLocaleString('es-GT', { maximumFractionDigits: 2 });

function mediana(numeros: number[]): number {
  const orden = [...numeros].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio]! : (orden[medio - 1]! + orden[medio]!) / 2;
}

/** Lo más que puede llevar una persona sin preguntar; nulo si no hay con qué comparar. */
function tope(forma: FormaDeLaPantalla, cantidades: number[]): number | null {
  if (forma.antes) return forma.antes.porPersona * VECES_DE_LA_HISTORIA;
  return cantidades.length < MINIMO_PARA_LA_MEDIANA ? null : mediana(cantidades) * VECES_DE_LA_MEDIANA;
}

function delGrupo(tarjeta: TarjetaEnEdicion, forma: FormaDeLaPantalla): CantidadRara[] {
  const total = comoNumero(tarjeta.total);
  const { antes, labor, unidad } = forma;
  if (total === null || !antes || total <= antes.total * VECES_DE_LA_HISTORIA) return [];
  const texto = `${labor} suma ${conMiles(total)} ${enPlural(unidad ?? 'tarea', total)}; el ${diaCorto(antes.fecha)} fueron ${conMiles(antes.total)}. ¿Está bien?`;
  return [{ llave: `${tarjeta.clave}:${total}`, texto, clave: tarjeta.clave }];
}

function porPersona(dia: DiaEnEdicion, tarjeta: TarjetaEnEdicion, forma: FormaDeLaPantalla): CantidadRara[] {
  const escritas = tarjeta.renglones.flatMap(({ ref, cantidad }) => {
    const numero = comoNumero(cantidad);
    return numero === null ? [] : [{ ref, numero }];
  });
  const maximo = tope(
    forma,
    escritas.map((e) => e.numero),
  );
  if (maximo === null) return [];
  return escritas
    .filter((e) => e.numero > maximo)
    .map(({ ref, numero }) => {
      const persona = dia.personas.find((p) => p.ref === ref);
      const texto = `${persona ? nombreDe(persona) : ''} lleva ${conMiles(numero)} ${enPlural(forma.unidad ?? 'tarea', numero)} en ${forma.labor}. ¿Está bien?`;
      return { llave: `${tarjeta.clave}:${ref}:${numero}`, texto, clave: tarjeta.clave, ref };
    });
}

export function cantidadesRaras(dia: DiaEnEdicion, formas: Formas): CantidadRara[] {
  if (dia.nadieTrabajo) return [];
  return dia.tarjetas.flatMap((tarjeta) => {
    const forma = formas.get(tarjeta.formaDeLaborId);
    if (forma?.forma !== 'destajo') return [];
    return tarjeta.modo === 'total_del_grupo' ? delGrupo(tarjeta, forma) : porPersona(dia, tarjeta, forma);
  });
}
