import type { LineaDeSaldoDeAuxiliar } from '../../../../core/contratos/contabilidad.contratos.js';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';

/** Las clases con su nombre y las filas de los activos al corte, separadas por lo que eran ese día. */
export interface ActivosParaCuadrar {
  clases: readonly { id: string; nombre: string }[];
  enUso: readonly FilaDeActivoParaReporte[];
  enConstruccion: readonly FilaDeActivoParaReporte[];
}

const suma = (filas: readonly FilaDeActivoParaReporte[], campo: 'costoCentavos' | 'acumuladaContableCentavos') =>
  filas.reduce((total, fila) => total + fila[campo], 0);

/**
 * Lo que Activos fijos tiene contra lo que Contabilidad lleva en el mayor al corte: por clase el costo de los activos en
 * uso y su depreciación acumulada contable (en negativo), y en «construcciones en curso» el costo de lo que aún se construye.
 * Siempre una línea por clase y la de construcciones, aun en cero, para que la cuadratura compare esas cuentas.
 */
export function lineasDeCuadratura({ clases, enUso, enConstruccion }: ActivosParaCuadrar): LineaDeSaldoDeAuxiliar[] {
  const porClase = clases.flatMap(({ id, nombre }) => {
    const suyos = enUso.filter((fila) => fila.claseId === id);
    return [
      { rol: 'activo_fijo', montoCentavos: suma(suyos, 'costoCentavos'), etiqueta: `Activos de ${nombre}` },
      {
        rol: 'depreciacion_acumulada',
        montoCentavos: 0 - suma(suyos, 'acumuladaContableCentavos'),
        etiqueta: `Depreciación acumulada de ${nombre}`,
      },
    ].map((linea) => ({ ...linea, rol: linea.rol as 'activo_fijo', llave: id, terceroId: null }));
  });
  const enCurso: LineaDeSaldoDeAuxiliar = {
    rol: 'construcciones_en_curso',
    llave: null,
    terceroId: null,
    montoCentavos: suma(enConstruccion, 'costoCentavos'),
    etiqueta: 'Activos en construcción',
  };
  return [...porClase, enCurso];
}
