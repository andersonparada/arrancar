import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PerdidaDeLoDevuelto } from '../../dto/devolucion-de-venta.dto.js';
import type { DevolucionDeVentaNueva } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { PerdidaPorRegistrar } from '../../puertos/puertos-de-perdidas.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import { recibirMercaderia, type LoRecibido } from './mercaderia-devuelta.js';
import type { PlanDeDevolucion } from './preparador.js';

export interface MercaderiaPorRecibir {
  operador: Operador;
  plan: PlanDeDevolucion;
  hoy: string;
  autorizadorId: string | null;
  perdida: PerdidaDeLoDevuelto | null | undefined;
}

function hechoDe(perdida: PerdidaDeLoDevuelto | null | undefined): PerdidaPorRegistrar['hecho'] {
  const { causa = 'sin_causa_exceptuada', causasPorArticulo, soporteNumero, soporteArchivoId = null } = perdida ?? {};
  return {
    ...{ tipo: 'merma', causa, soporteArchivoId, soporteNumero: soporteNumero?.trim() || null },
    ...(causasPorArticulo && { causasPorArticulo }),
  };
}

/** Lo perdido sale por ajuste el mismo día, aprobado por quien autorizó la devolución. */
async function darDeBaja(
  { perdidas }: DependenciasDeDevolverVenta,
  { operador, hoy, autorizadorId, perdida }: MercaderiaPorRecibir,
  { renglones, motivo, venta }: { renglones: LoRecibido['perdidas']; motivo: string; venta: string },
): Promise<string[]> {
  if (renglones.length === 0) return [];
  return perdidas.registrar(operador, {
    ...{ fecha: hoy, motivo, referencia: `Devolución de la venta ${venta}`.trim() },
    ...{ autorizadoPor: autorizadorId!, hecho: hechoDe(perdida), renglones },
  });
}

/** Regresa al kardex lo devuelto, lo anota y da de baja lo que se perdió. @returns los avisos. */
export async function recibirLaMercaderia(
  dependencias: DependenciasDeDevolverVenta,
  pedido: MercaderiaPorRecibir,
  { id: devolucionId, ventaId, cajaId, claseDeCaja, motivo }: DevolucionDeVentaNueva,
): Promise<string[]> {
  const { operador, plan, hoy } = pedido;
  const { lineas, insumos, perdidas } = await recibirMercaderia(dependencias, {
    ...{ operador, filas: plan.filas, fecha: hoy, motivo },
    cabecera: { devolucionId, ventaId, cajaId, claseDeCaja },
  });
  await dependencias.devolucionesDeVenta.agregarLineas(lineas);
  await dependencias.devolucionesDeVenta.agregarInsumos(insumos);
  const venta = plan.venta.numeroImpreso ?? '';
  return darDeBaja(dependencias, pedido, { renglones: perdidas, motivo, venta });
}
