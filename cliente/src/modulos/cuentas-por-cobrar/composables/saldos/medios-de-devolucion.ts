import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { MedioDeDevolucion, SolicitudDeDevolucion } from '../../servicios/tipos-de-saldos';
import type { MedioDeCobro } from '../../servicios/tipos-de-cobros';
import type { EdicionDeDevolucion, Origen } from './edicion-de-devolucion';

/** Las mismas reglas que aplica el servidor; aquí solo para no ofrecer lo que va a rechazar. */

export interface SituacionDeLaEmpresa {
  bancosActivo: boolean;
  cajaEncendida: boolean;
}

export const NOMBRES_DE_MEDIOS: Record<MedioDeDevolucion, string> = {
  efectivo: 'Efectivo',
  cheque: 'Cheque',
  nota_de_debito: 'Nota de débito (transferencia o retiro)',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
};

type Procedencia = Pick<Origen, 'efectivoPorDepositar' | 'medio'>[];

const todoPorDepositar = (elegidos: Procedencia): boolean =>
  elegidos.length > 0 && elegidos.every(({ efectivoPorDepositar }) => efectivoPorDepositar);

/** El efectivo sale de recibos directos por depositar o, sin Bancos ni caja, de cualquier saldo. */
export function mediosDisponibles(elegidos: Procedencia, empresa: SituacionDeLaEmpresa): MedioDeDevolucion[] {
  const { bancosActivo, cajaEncendida } = empresa;
  const otros: MedioDeDevolucion[] = bancosActivo
    ? ['cheque', 'nota_de_debito']
    : ['cheque', 'transferencia', 'tarjeta'];
  const efectivo = todoPorDepositar(elegidos) || (!bancosActivo && !cajaEncendida);
  return efectivo ? ['efectivo', ...otros] : otros;
}

/** El medio con que pagó el cliente, si todos los saldos elegidos son del mismo y se admite; si no, ninguno. */
export function medioOriginal(elegidos: Procedencia, disponibles: MedioDeDevolucion[]): MedioDeDevolucion | null {
  const medios = new Set<MedioDeCobro | null>(elegidos.map(({ medio }) => medio));
  const [unico] = medios;
  return medios.size === 1 && unico && disponibles.includes(unico) ? unico : null;
}

/** El cheque y la nota de una empresa con Bancos crean un movimiento. */
export const creaMovimiento = (medio: MedioDeDevolucion | null, bancosActivo: boolean): boolean =>
  bancosActivo && (medio === 'cheque' || medio === 'nota_de_debito');

export const pideReferencia = (medio: MedioDeDevolucion | null, bancosActivo: boolean): boolean =>
  !!medio && medio !== 'efectivo' && !creaMovimiento(medio, bancosActivo);

export const admiteReferencia = (medio: MedioDeDevolucion | null, bancosActivo: boolean): boolean =>
  !!medio && !(creaMovimiento(medio, bancosActivo) && medio === 'cheque');

type Errores = Record<string, string>;

export function erroresDelMedio(edicion: EdicionDeDevolucion, bancosActivo: boolean): Errores {
  const { medio } = edicion;
  if (!medio) return { medio: 'Elija cómo se devuelve el dinero.' };
  if (creaMovimiento(medio, bancosActivo)) {
    if (medio === 'cheque') return edicion.chequeraId ? {} : { chequeraId: 'Elija la chequera.' };
    return edicion.cuentaBancariaId ? {} : { cuentaBancariaId: 'Elija la cuenta bancaria.' };
  }
  if (pideReferencia(medio, bancosActivo) && !edicion.referencia.trim()) {
    return { referencia: 'Escriba la referencia: sin movimiento en el banco es obligatoria.' };
  }
  return {};
}

/** Solo lo que el medio usa: el servidor rechaza lo que sobra. */
export function datosDelMedio(edicion: EdicionDeDevolucion, bancosActivo: boolean): Partial<SolicitudDeDevolucion> {
  const medio = edicion.medio!;
  const datos: Partial<SolicitudDeDevolucion> = { medio };
  const referencia = textoONulo(edicion.referencia);
  if (referencia && admiteReferencia(medio, bancosActivo)) datos.referencia = referencia;
  if (!creaMovimiento(medio, bancosActivo)) return datos;
  const beneficiario = textoONulo(edicion.beneficiario);
  if (beneficiario) datos.beneficiario = beneficiario;
  if (medio === 'cheque') return { ...datos, chequeraId: edicion.chequeraId!, noNegociable: edicion.noNegociable };
  return { ...datos, cuentaBancariaId: edicion.cuentaBancariaId! };
}

export interface DatosDeLosAvisos extends SituacionDeLaEmpresa {
  elegidos: Procedencia;
  medio: MedioDeDevolucion | null;
  totalCentavos: number;
  /** Desde cuánto efectivo se sugiere cheque o transferencia; 0 lo apaga. */
  avisoDesdeCentavos: number;
}

const porLosSaldos = ({ elegidos, bancosActivo, cajaEncendida }: DatosDeLosAvisos): string | null => {
  if (elegidos.length === 0 || todoPorDepositar(elegidos)) return null;
  if (cajaEncendida) {
    return 'Con la caja encendida, el efectivo se devuelve desde un turno abierto y esa opción todavía no está disponible. Devuélvalo por otro medio o aplíquelo a otra factura.';
  }
  const hayGuardado = elegidos.some(({ efectivoPorDepositar }) => efectivoPorDepositar);
  return bancosActivo && hayGuardado
    ? 'Para devolver en efectivo, marque solo recibos directos en efectivo sin depositar; lo demás va en otra devolución.'
    : null;
};

/** Lo que conviene saber antes de devolver; ninguno bloquea. */
export function avisosDeDevolucion(datos: DatosDeLosAvisos): string[] {
  const { medio, cajaEncendida, totalCentavos, avisoDesdeCentavos } = datos;
  const enEfectivo = medio === 'efectivo';
  const avisos = [
    porLosSaldos(datos),
    enEfectivo && cajaEncendida ? 'Entréguelo del efectivo guardado, no de la caja.' : null,
    enEfectivo && avisoDesdeCentavos > 0 && totalCentavos >= avisoDesdeCentavos
      ? 'Es un monto grande para entregarlo en efectivo: conviene un cheque o una transferencia.'
      : null,
  ];
  return avisos.filter((aviso): aviso is string => aviso !== null);
}
