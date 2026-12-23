import type { AjusteDeRentaPropuesto } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import {
  avisosDeLaRenta,
  mensajeDeArticuloPorResolver,
  otrosProductos,
  rotuloDeContrato,
  sinCeros,
  type HechosDeLaRenta,
} from '../../../dominio/avisos-de-renta-al-cerrar.js';
import type { RentaPorResolver } from '../../../dominio/errores-de-ajuste-de-renta.js';
import type { AvisoDeCierre, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import type { CuentasDeRentaDelCiclo } from './revisor-de-renta-del-cierre.js';

/** Lo que se dice de cada contrato; la confirmación y la baja a cero salen de los ajustes pedidos. */
export function avisosDeLosContratos(
  revision: CuentasDeRentaDelCiclo,
  ajustes: readonly AjusteDeRentaPropuesto[],
  solicitud: SolicitudDeCierre = {},
): AvisoDeCierre[] {
  return revision.cuentas.flatMap(({ cuenta: { contratoId } }, indice) => {
    const pedido = solicitud.ajustesDeRenta?.find((uno) => uno.contratoId === contratoId);
    const ajuste = ajustes.find((uno) => uno.contratoId === contratoId);
    return avisosDeLaRenta(revision.hechos[indice]!, {
      topeDuro: revision.topeDuro,
      confirmado: pedido?.confirmarArticuloDistinto === true,
      bajadaACero: ajuste !== undefined && Number(ajuste.cantidad) === 0,
    });
  });
}

/** El devengo o la reversión de cada ajuste, con el arrendante, el producto y la unidad. */
function avisoDeAjuste(ajuste: AjusteDeRentaPropuesto, hechos: HechosDeLaRenta): AvisoDeCierre {
  const { unidad, articuloNombre } = ajuste;
  const de = (cantidad: string) => `${sinCeros(cantidad.replace('-', ''))} ${unidad} de ${articuloNombre}`;
  if (Number(ajuste.cantidad) === 0)
    return {
      codigo: 'renta_no_devengada',
      mensaje: `${rotuloDeContrato(hechos)}renta no devengada por decisión de quien cierra (faltaban ${de(ajuste.cantidadPropuesta)}).`,
    };
  const accion = ajuste.sentido === 'revertir' ? 'se revierte' : 'se devenga';
  return {
    codigo: 'renta_ajustada_al_cerrar',
    mensaje: `${rotuloDeContrato(hechos)}${accion} ${de(ajuste.cantidad)} para ajustar la renta a la cosecha real.`,
  };
}

/** Los otros productos cosechados van al final del aviso del contrato; si no tiene otro aviso, al final del ajuste. */
export function avisosDeAjustes(
  revision: CuentasDeRentaDelCiclo,
  ajustes: readonly AjusteDeRentaPropuesto[],
): AvisoDeCierre[] {
  return ajustes.map((ajuste) => {
    const hechos = revision.hechos[revision.cuentas.findIndex((c) => c.cuenta.contratoId === ajuste.contratoId)]!;
    const aviso = avisoDeAjuste(ajuste, hechos);
    const sinAviso = avisosDeLaRenta(hechos, { topeDuro: false, confirmado: false, bajadaACero: false }).length === 0;
    return sinAviso ? { ...aviso, mensaje: aviso.mensaje + otrosProductos(hechos) } : aviso;
  });
}

/** Los contratos cuyo ajuste quedó con el producto sin resolver, con el mismo texto de su aviso. */
export function rentasPorResolver(
  revision: CuentasDeRentaDelCiclo,
  ajustes: readonly AjusteDeRentaPropuesto[],
): RentaPorResolver[] {
  return ajustes.flatMap(({ contratoId, numeroDeContrato, articuloDistinto }) => {
    if (articuloDistinto === null) return [];
    const hechos = revision.hechos[revision.cuentas.findIndex((c) => c.cuenta.contratoId === contratoId)]!;
    const mensaje = mensajeDeArticuloPorResolver(hechos) + otrosProductos(hechos);
    return [{ contratoId, numero: numeroDeContrato, estado: articuloDistinto, mensaje }];
  });
}
