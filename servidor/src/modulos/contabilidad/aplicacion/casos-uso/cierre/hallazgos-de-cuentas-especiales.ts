import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { CuentaSinEnlace } from '../../puertos/puertos-de-cierre.js';
import { hallazgoDeCuentaSinEnlace, hallazgoDeSaldoPendiente } from './hallazgos-del-mes.js';

export type Especiales = Record<
  'puente' | 'porRegularizar' | 'ajustes' | 'ivaPorRectificar' | 'retenciones' | 'salidasPorClasificar',
  string | null
>;

const REGLAS_DE_SALDO = [
  {
    codigo: 'puente_de_apertura_con_saldo',
    clave: 'puente',
    rol: 'puente_de_apertura',
    motivo: 'La puente de apertura debe quedar en cero: lo que sobra es una diferencia de la carga inicial.',
  },
  {
    codigo: 'apertura_por_regularizar_con_saldo',
    clave: 'porRegularizar',
    rol: 'apertura_por_regularizar',
    motivo:
      'Es lo que el contador debe regularizar contra su causa (una compra que ya estaba en los saldos iniciales, un error del año o de años anteriores, o una condonación).',
  },
  {
    codigo: 'retenciones_de_apertura_con_saldo',
    clave: 'retenciones',
    rol: 'retenciones_de_apertura',
    motivo:
      'Son retenciones de la apertura que no se sabe si se enteraron: el contador debe enterarlas o regularizarlas.',
  },
  {
    codigo: 'salidas_por_clasificar_con_saldo',
    clave: 'salidasPorClasificar',
    rol: 'salidas_por_clasificar',
    motivo:
      'Es dinero guardado que salió como «Otra cosa»: el contador debe pasarlo a la cuenta que corresponda (una factura pagada va contra Proveedores).',
  },
] as const;

/**
 * Con «Compras ya pagadas» el pago ya debitó Proveedores contra esta cuenta (LC-DP-9). Saldo deudor: salió dinero como
 * «Otra cosa» y falta clasificarlo (pasarlo a Proveedores lo haría dos veces). Acreedor: falta la salida de un pago.
 */
const SALIDAS_CON_COMPRAS_PAGADAS = {
  deudor: 'Es dinero guardado que salió como «Otra cosa» y falta clasificar. No lo pase a Proveedores.',
  acreedor: 'Es un pago de factura sin su salida del dinero guardado, o con la salida anotada otro día.',
} as const;

/** Lo que se sabe del mayor: las cuentas de cada rol, las que quedaron sin enlace y sus saldos. */
export interface LibroDeCuentas {
  especiales: Especiales;
  viejas: readonly CuentaSinEnlace[];
  mayor: ReadonlyMap<string, number>;
  etiquetas: ReadonlyMap<string, string>;
  /** La empresa anota en el Libro de compras cómo se pagó cada compra. */
  comprasPagadas?: boolean;
}

const deRol = (viejas: readonly CuentaSinEnlace[], rol: RolDeCuenta) =>
  viejas.filter((vieja) => vieja.rol === rol).map(({ cuentaId }) => cuentaId);

/** Un hallazgo por cuenta con saldo: la enlazada hoy y las viejas, para que cambiar el enlace no lo quite (H9). */
export function hallazgosDeCuentasEspeciales(libro: LibroDeCuentas) {
  const { especiales, viejas, mayor, etiquetas, comprasPagadas } = libro;
  return REGLAS_DE_SALDO.flatMap(({ codigo, clave, rol, motivo: general }) => {
    const conPagos = comprasPagadas === true && rol === 'salidas_por_clasificar';
    const motivoDe = (saldo: number) =>
      conPagos ? SALIDAS_CON_COMPRAS_PAGADAS[saldo > 0 ? 'deudor' : 'acreedor'] : general;
    const actual = especiales[clave];
    const ids = [...(actual === null ? [] : [actual]), ...deRol(viejas, rol)];
    return ids.flatMap((id) =>
      hallazgoDeSaldoPendiente({
        codigo,
        cuenta: etiquetas.get(id) ?? id,
        saldoCentavos: mayor.get(id) ?? 0,
        motivo: motivoDe(mayor.get(id) ?? 0),
      }),
    );
  });
}

/** Los roles por revertir que todavía tienen saldo, en su cuenta de hoy o en una vieja. */
export function rolesConSaldo({
  porRevertir,
  viejas,
  mayor,
}: LibroDeCuentas & { porRevertir: ReadonlyMap<RolDeCuenta, string> }): Set<RolDeCuenta> {
  const conSaldo = (id: string) => (mayor.get(id) ?? 0) !== 0;
  const actuales = [...porRevertir].filter(([, id]) => conSaldo(id)).map(([rol]) => rol);
  return new Set([...actuales, ...viejas.filter(({ cuentaId }) => conSaldo(cuentaId)).map(({ rol }) => rol)]);
}

interface SinEnlace extends LibroDeCuentas {
  deBalance: ReadonlySet<string>;
  /** Las cuentas que ya salen con motivo por otro hallazgo. */
  yaDichas: ReadonlySet<string>;
}

/** Las cuentas de balance sin enlace que se quedaron con saldo (H6); las de resultados se cierran con el ejercicio. */
export function hallazgosDeCuentasSinEnlace(datos: SinEnlace): HallazgoDeCierre[] {
  const { viejas, mayor, etiquetas, deBalance, yaDichas } = datos;
  const conMotivo = new Set(REGLAS_DE_SALDO.flatMap(({ rol }) => deRol(viejas, rol)));
  return [...new Set(viejas.map(({ cuentaId }) => cuentaId))]
    .filter((id) => deBalance.has(id) && !conMotivo.has(id) && !yaDichas.has(id) && (mayor.get(id) ?? 0) !== 0)
    .map((id) => hallazgoDeCuentaSinEnlace(etiquetas.get(id) ?? id, mayor.get(id)!));
}
