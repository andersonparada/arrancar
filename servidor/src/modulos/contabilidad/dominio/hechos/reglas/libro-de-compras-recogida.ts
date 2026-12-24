import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type {
  DatosDeDocumentoRegistrado,
  LineaDeDocumentoRegistrado,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { CandidataDeContraria } from '../partida-contraria.js';
import type { LineaPlanificada } from '../plan-de-hecho.js';
import { numeroDeDocumento } from './glosas.js';

/** Lo que la contraria de una compra necesita saber además de su alta. */
export interface SituacionDeLaCompra {
  periodoDeclarado: boolean;
  /** La puente en la que la apertura trajo una línea; `rol` sin `dentro` si ya la había dejado; `null` si no pasa por ninguna. */
  puenteDe(linea: LineaDeDocumentoRegistrado): { rol: RolDeCuenta; dentro: boolean } | null;
}

type Lado = 'debe' | 'haber';

const NOMBRES_DE_MODULO: Record<string, string> = {
  'cuentas-por-pagar': 'Cuentas por pagar',
  'caja-chica': 'Caja chica',
  'cuentas-por-liquidar': 'Cuentas por liquidar',
};

const enLado = (lado: Lado, monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });

const nombreDe = (datos: DatosDeDocumentoRegistrado): string =>
  `${datos.tipo === 'nota_de_credito' ? 'nota de crédito' : 'compra'} ${numeroDeDocumento(datos.serie, datos.numero)}`;

/** Lo que se quita de la deuda con el proveedor o de lo que quedó por asignar: el total menos lo retenido. */
function deLaDeuda(datos: DatosDeDocumentoRegistrado, lado: Lado): CandidataDeContraria {
  const retenido = datos.retenciones.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  const esDeuda = datos.destino === 'cuentas-por-pagar';
  const base: Pick<LineaPlanificada, 'rol' | 'proveedorId' | 'documentoId'> = esDeuda
    ? { rol: 'proveedores', proveedorId: datos.proveedorId }
    : { rol: 'documentos_por_asignar', documentoId: datos.documentoId };
  const que = esDeuda ? 'Deuda con el proveedor' : 'Documento por asignar';
  const sinInformar =
    `${que} que ${NOMBRES_DE_MODULO[datos.destino]} no informó en la apertura: ${nombreDe(datos)}. ` +
    `Se salda contra la cuenta donde el contador dejó ${esDeuda ? 'esa deuda' : 'ese saldo'}`;
  return {
    linea: { ...base, ...enLado(lado, datos.totalCentavos - retenido) },
    porRegularizar: { concepto: 'deuda', descripcion: sinInformar, sinInformar },
  };
}

function deLasRetenciones(datos: DatosDeDocumentoRegistrado, lado: Lado): CandidataDeContraria[] {
  return datos.retenciones.map(({ impuesto, regla, montoCentavos }) => ({
    linea: { rol: 'retencion_por_pagar', llave: regla, ...enLado(lado, montoCentavos) },
    porRegularizar: {
      concepto: `retencion:${regla}`,
      descripcion: `Retención de ${impuesto.toUpperCase()} de una compra incluida en la apertura; revise si ya se enteró`,
    },
  }));
}

/** El costo de una línea (con su IVA no acreditable), en la puente que la trajo o en la transitoria, en un solo monto. */
function delCosto(
  datos: DatosDeDocumentoRegistrado,
  linea: LineaDeDocumentoRegistrado,
  { lado, puente }: { lado: Lado; puente: ReturnType<SituacionDeLaCompra['puenteDe']> },
): CandidataDeContraria {
  const monto = linea.totalCentavos - linea.ivaCentavos + linea.ivaNoAcreditableCentavos;
  return {
    linea: { rol: puente?.rol ?? 'gasto_por_concepto', ...enLado(lado, monto) },
    fueraDeSuCuenta: !puente?.dentro,
    porRegularizar: {
      concepto: 'costo',
      descripcion:
        `Costo que la apertura ya incluía: ${nombreDe(datos)}. ` +
        'Se salda contra el gasto o, si es de otro ejercicio, contra ajustes de ejercicios anteriores',
    },
  };
}

function delIva(linea: LineaDeDocumentoRegistrado, lado: Lado, declarado: boolean): CandidataDeContraria {
  const rol = declarado ? 'iva_por_rectificar' : 'iva_credito_fiscal';
  return {
    linea: { rol, ...enLado(lado, linea.ivaCentavos - linea.ivaNoAcreditableCentavos) },
    porRegularizar: { concepto: 'iva', descripcion: 'IVA de una compra incluida en la apertura' },
  };
}

/**
 * Las líneas que quitan lo que la apertura trajo de una compra (o, al revés, de una nota de crédito): la deuda o lo que
 * quedó por asignar, las retenciones, el costo de cada línea y su IVA.
 */
export function candidatasDeLaCompra(
  datos: DatosDeDocumentoRegistrado,
  { periodoDeclarado, puenteDe }: SituacionDeLaCompra,
): CandidataDeContraria[] {
  const esNota = datos.tipo === 'nota_de_credito';
  const alDebe: Lado = esNota ? 'haber' : 'debe';
  const alHaber: Lado = esNota ? 'debe' : 'haber';
  return [
    deLaDeuda(datos, alDebe),
    ...deLasRetenciones(datos, alDebe),
    ...datos.lineas.flatMap((linea) => [
      delCosto(datos, linea, { lado: alHaber, puente: puenteDe(linea) }),
      delIva(linea, alHaber, periodoDeclarado),
    ]),
  ];
}
