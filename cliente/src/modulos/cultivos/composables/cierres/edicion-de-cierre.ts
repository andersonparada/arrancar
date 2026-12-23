import type { AjusteDeRenta, PropuestaDeCierre, SolicitudDeCierre } from '../../servicios/cierres.api';

/** Con qué fecha se cierra: la que se escribe, la de la última cosecha o la del último movimiento del ciclo. */
export type ModoDeFechaDeCierre = 'otra' | 'ultima_cosecha' | 'ultimo_movimiento';

/** Lo que el operador cambió de un ajuste de renta propuesto; vacío significa «dejar lo propuesto». */
export interface AjusteEditado {
  cantidad: string;
  valorUnitario: string;
  motivo: string;
  /** «Confirmo que ahora se paga con otro producto». */
  confirmar?: boolean;
}

/** Lo escrito en la ventana de cerrar el ciclo. */
export interface EdicionDeCierre {
  abierta: boolean;
  modo: ModoDeFechaDeCierre;
  fecha: string;
  /** El precio en finca (Q por unidad) que se anota por artículo; vacío usa el del catálogo. */
  precios: Record<string, string>;
  ajustes: Record<string, AjusteEditado>;
}

export const MODOS_DE_FECHA: Record<ModoDeFechaDeCierre, string> = {
  otra: 'Otra fecha',
  ultima_cosecha: 'Fecha de la última cosecha',
  ultimo_movimiento: 'Fecha del último movimiento',
};

/** El cierre al abrir la ventana: hoy, sin cambios a lo propuesto. */
export const cierreNuevo = (hoy: string): EdicionDeCierre => ({
  abierta: true,
  modo: 'otra',
  fecha: hoy,
  precios: {},
  ajustes: {},
});

const texto = (valor: string | undefined): string => (valor ?? '').trim();

function ajustesPedidos(ajustes: EdicionDeCierre['ajustes']): NonNullable<SolicitudDeCierre['ajustesDeRenta']> {
  return Object.entries(ajustes).flatMap(([contratoId, ajuste]) => {
    const cantidad = texto(ajuste.cantidad);
    const valorUnitario = texto(ajuste.valorUnitario);
    const motivo = texto(ajuste.motivo);
    const confirmar = ajuste.confirmar === true;
    if (!cantidad && !valorUnitario && !confirmar) return [];
    return [
      {
        contratoId,
        ...(confirmar ? { confirmarArticuloDistinto: true } : {}),
        ...(cantidad ? { cantidad } : {}),
        ...(valorUnitario ? { valorUnitario } : {}),
        ...(motivo ? { motivo } : {}),
      },
    ];
  });
}

/** Lo que viaja al servidor para proponer o cerrar: solo lo que el operador cambió. */
export function solicitudDeCierre(edicion: EdicionDeCierre): SolicitudDeCierre {
  const precios = Object.entries(edicion.precios)
    .map(([articuloId, precio]) => ({ articuloId, precio: texto(precio) }))
    .filter(({ precio }) => precio !== '');
  const ajustes = ajustesPedidos(edicion.ajustes);
  return {
    ...(edicion.modo === 'otra' && edicion.fecha ? { fecha: edicion.fecha } : {}),
    ...(edicion.modo === 'ultima_cosecha' ? { enLaFechaDeLaUltimaCosecha: true } : {}),
    ...(edicion.modo === 'ultimo_movimiento' ? { enLaFechaDelUltimoMovimiento: true } : {}),
    ...(precios.length ? { preciosEnFinca: precios } : {}),
    ...(ajustes.length ? { ajustesDeRenta: ajustes } : {}),
  };
}

/** Los ajustes que devengan renta: son los que el operador puede bajar o valorar; los que revierten solo se muestran. */
export const ajustesPorRevisar = (propuesta: PropuestaDeCierre): AjusteDeRenta[] =>
  propuesta.ajustesDeRenta.filter(({ sentido }) => sentido === 'devengar');

const esNumero = (valor: string): boolean => valor !== '' && Number.isFinite(Number(valor)) && Number(valor) >= 0;

/** ¿Bajó la cantidad a devengar por debajo de lo propuesto? Eso pide motivo. */
export const bajaLaRenta = (ajuste: AjusteEditado | undefined, propuesto: AjusteDeRenta): boolean => {
  const cantidad = texto(ajuste?.cantidad);
  return cantidad !== '' && Number(cantidad) < Number(propuesto.cantidadPropuesta);
};

const hayPrecioMalo = (edicion: EdicionDeCierre): boolean =>
  [...Object.values(edicion.precios), ...Object.values(edicion.ajustes).map((a) => a.valorUnitario)].some(
    (precio) => texto(precio) !== '' && !esNumero(texto(precio)),
  );

/** Las rentas que se bajaron (hasta cero) y todavía no tienen escrito el porqué. */
export const bajasSinMotivo = (edicion: EdicionDeCierre, propuesta: PropuestaDeCierre): AjusteDeRenta[] =>
  ajustesPorRevisar(propuesta).filter((ajuste) => {
    const editado = edicion.ajustes[ajuste.contratoId];
    return bajaLaRenta(editado, ajuste) && !texto(editado?.motivo);
  });

export const FALTA_EL_MOTIVO = 'Explique en el motivo por qué baja la renta que falta anotar.';

/** ¿Quien cierra dijo que no se paga esta renta? (cantidad cero). */
export const sinPagar = (ajuste: AjusteEditado | undefined): boolean => {
  const cantidad = texto(ajuste?.cantidad);
  return cantidad !== '' && Number(cantidad) === 0;
};

/** Qué falta resolver del producto de un ajuste, dicho como se corrige; `null` si no falta nada. */
export function faltaDelProducto(edicion: EdicionDeCierre, ajuste: AjusteDeRenta): string | null {
  const editado = edicion.ajustes[ajuste.contratoId];
  if (!ajuste.articuloDistinto || sinPagar(editado)) return null;
  if (ajuste.articuloDistinto === 'bloqueado')
    return `${ajuste.arrendante}: la empresa no permite pagar con ${ajuste.articuloNombre}. Corrija el producto en Parcelas o marque que esa renta no se paga.`;
  return editado?.confirmar
    ? null
    : `${ajuste.arrendante}: confirme que ahora se paga con ${ajuste.articuloNombre}, o marque que esa renta no se paga.`;
}

/** Lo que falta o está mal antes de cerrar, dicho como se corrige; `null` si se puede cerrar. */
export function faltaParaCerrar(edicion: EdicionDeCierre, propuesta: PropuestaDeCierre | null): string | null {
  if (!propuesta) return 'Espere a que se calcule el cierre.';
  if (propuesta.rechazoDeFecha) return `${propuesta.rechazoDeFecha.mensaje} Elija otra fecha.`;
  if (hayPrecioMalo(edicion)) return 'Un precio debe ser un número, por ejemplo 12.50.';
  if (bajasSinMotivo(edicion, propuesta).length) return FALTA_EL_MOTIVO;
  const porResolver = ajustesPorRevisar(propuesta).map((ajuste) => faltaDelProducto(edicion, ajuste));
  return porResolver.find((falta) => falta !== null) ?? null;
}

/** Lo que se le dice al operador antes de cerrar: qué pasa con el ciclo. */
export const RESUMEN_DE_CIERRE =
  'El ciclo queda cerrado: ya no recibe labores, aplicaciones ni cosechas, y su costo se liquida contra Inventarios. Si algo falla, se puede reabrir.';

/** Lo que se le dice antes de reabrir: qué se deshace. */
export const RESUMEN_DE_REAPERTURA =
  'Se deshace el ajuste del cierre en Inventarios y el ciclo vuelve a estar en curso. El motivo queda en la auditoría. Solo se puede si el mes del cierre sigue abierto.';

/** El nombre de cada producto del ciclo según sus cosechas, para rotular los precios que el cierre pide. */
export function nombresDeProductos(
  cosechas: ReadonlyArray<{ renglones: ReadonlyArray<{ articuloId: string; articuloNombre: string }> }>,
): Record<string, string> {
  return Object.fromEntries(
    cosechas.flatMap(({ renglones }) =>
      renglones.map(({ articuloId, articuloNombre }) => [articuloId, articuloNombre]),
    ),
  );
}
