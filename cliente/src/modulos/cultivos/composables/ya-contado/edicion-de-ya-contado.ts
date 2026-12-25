import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { LineaPorAsignar } from '../../servicios/asignaciones.api';
import type {
  CicloConSaldo,
  CompraYaContada,
  DatosDeYaContado,
  OpcionesDeYaContado,
} from '../../servicios/compras-ya-contadas.api';
import { centavosDe } from '../asignaciones/edicion-de-asignacion';
import { nombreDelMes } from '../renta/meses-de-renta';

/** Lo escrito en la ventana «Este gasto ya está contado». */
export interface EdicionDeYaContado {
  abierta: boolean;
  linea: LineaPorAsignar | null;
  opciones: OpcionesDeYaContado | null;
  cicloId: string | null;
  monto: string;
}

export const YA_CONTADO_CERRADO: EdicionDeYaContado = {
  abierta: false,
  linea: null,
  opciones: null,
  cicloId: null,
  monto: '',
};

export const AVISO_PASA_DE_LO_GASTADO =
  'Ya marcó más de lo que anotó en «Ya gastado». Es normal si la siembra empezó a media cosecha. Si no, revise el monto.';

/** La ventana recién abierta: propone todo lo pendiente y, si solo hay una siembra, la elige. */
export const edicionDeYaContado = (linea: LineaPorAsignar, opciones: OpcionesDeYaContado): EdicionDeYaContado => ({
  abierta: true,
  linea,
  opciones,
  cicloId: opciones.ciclos.length === 1 ? opciones.ciclos[0]!.cicloId : null,
  monto: opciones.porAsignar,
});

export const insigniaDeAntes = (linea: LineaPorAsignar): string =>
  `De antes de empezar (${formatearFecha(linea.fecha)})`;

export const cicloElegido = ({ opciones, cicloId }: EdicionDeYaContado): CicloConSaldo | null =>
  opciones?.ciclos.find((ciclo) => ciclo.cicloId === cicloId) ?? null;

/** Con qué empezó la siembra elegida y cuánto se marcó ya. */
export function textoDelCiclo(ciclo: CicloConSaldo): string {
  const rubros = ciclo.renglones.map((r) => `${formatearMonto(r.monto)} en ${r.rubroNombre}`).join(', ');
  return (
    `${ciclo.nombre} empezó con ${formatearMonto(ciclo.saldo)} al ${formatearFecha(ciclo.fechaDeCorte)}, ` +
    `de ellos ${rubros}. Ya marcó ${formatearMonto(ciclo.yaMarcado)} en otras compras.`
  );
}

export const ayudaDelMonto = (conIva: boolean): string =>
  `${conIva ? 'Con el IVA incluido.' : 'Sin el IVA que recupera.'} Si solo era una parte, escriba esa parte.`;

/** Lo que falta para poder guardar; `null` si ya se puede. */
export function faltaParaMarcar(edicion: EdicionDeYaContado): string | null {
  const monto = centavosDe(edicion.monto);
  if (edicion.opciones?.impedimento) return edicion.opciones.impedimento;
  if (!cicloElegido(edicion)) return 'Elija la siembra.';
  if (monto === null || monto <= 0) return 'Escriba cuánto ya estaba contado.';
  if (monto > (centavosDe(edicion.opciones!.porAsignar) ?? 0)) {
    return `De esta compra solo quedan ${formatearMonto(edicion.opciones!.porAsignar)}.`;
  }
  return null;
}

/** ¿Lo marcado pasaría de lo anotado en «Ya gastado»? */
export function pasaDeLoGastado(edicion: EdicionDeYaContado): boolean {
  const ciclo = cicloElegido(edicion);
  if (!ciclo) return false;
  const marcado = (centavosDe(ciclo.yaMarcado) ?? 0) + (centavosDe(edicion.monto) ?? 0);
  return marcado > (centavosDe(ciclo.saldo) ?? 0);
}

/** Lo que va a pasar, dicho antes de guardar. */
export function textoAntesDeMarcar(edicion: EdicionDeYaContado): string {
  if (faltaParaMarcar(edicion)) return '';
  const { primerDiaAbierto, fechaDeEfecto } = edicion.opciones!;
  const mes = nombreDelMes(primerDiaAbierto ?? fechaDeEfecto).toLowerCase();
  return (
    `La siembra se queda con el mismo costo. ${formatearMonto(edicion.monto)} salen del gasto de ${mes}. ` +
    'La factura sigue registrada y lo que le debe al proveedor no cambia.'
  );
}

export function textoDeMesCerrado({ fechaDeEfecto, primerDiaAbierto }: OpcionesDeYaContado): string {
  if (!primerDiaAbierto) return '';
  const mes = nombreDelMes(fechaDeEfecto);
  return `${mes} ya está cerrado: el cambio queda con fecha ${formatearFecha(primerDiaAbierto)}.`;
}

export const textoSiFaltaba = (cargaCerrada: boolean): string =>
  cargaCerrada
    ? '¿No estaba contada? La carga inicial ya se cerró: hable con su contador.'
    : '¿No estaba contada? Corrija primero «Ya gastado» y después márquela.';

export const datosDeYaContado = (edicion: EdicionDeYaContado, confirmado: boolean): DatosDeYaContado => ({
  lineaId: edicion.linea!.lineaId,
  cicloId: edicion.cicloId!,
  monto: edicion.monto.trim(),
  confirmarMayorQueElSaldo: confirmado,
});

/** El aviso al guardar. A la apertura solo se la nombra con Contabilidad y si hubo partida. */
export function textoDeGuardado(marca: CompraYaContada, conContabilidad: boolean): string {
  const sinPartida = marca.avisos.some((aviso) => aviso.codigo === 'ya_contado_sin_partida');
  const apertura =
    conContabilidad && !sinPartida
      ? `Su contador debe saldar ${formatearMonto(marca.monto)} en «Apertura por regularizar».`
      : '';
  const sinConfirmados = marca.avisos.filter((aviso) => aviso.codigo !== 'ya_contado_pasa_del_saldo_inicial');
  return ['Listo. No se sumó a la siembra.', apertura, ...sinConfirmados.map((aviso) => aviso.mensaje)]
    .filter(Boolean)
    .join(' ');
}

/** «Compras ya contadas aquí: 2, Q900.00», contando solo las que siguen marcadas. */
export function resumenDeContadas(marcas: CompraYaContada[]): string {
  const vigentes = marcas.filter((marca) => marca.estado === 'vigente');
  const centavos = vigentes.reduce((suma, marca) => suma + (centavosDe(marca.monto) ?? 0), 0);
  return `Compras ya contadas aquí: ${vigentes.length}, ${formatearMonto((centavos / 100).toFixed(2))}`;
}
