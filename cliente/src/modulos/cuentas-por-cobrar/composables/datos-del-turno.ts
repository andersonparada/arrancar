import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { ETIQUETA_DE_ORIGEN } from '../textos';
import type { Arqueo, Caja, ResumenDelTurno, Turno } from '../servicios/tipos-de-caja';

/** Los orígenes que dejan dinero en la caja (solo para mostrar el signo; el esperado lo calcula el servidor). */
const ENTRAN = new Set(['pago_de_venta', 'ingreso', 'abono_de_cartera']);

/** Una fila del resumen del turno: de dónde viene el dinero y cuánto suma o resta. */
export interface FilaDelResumen {
  origen: string;
  titulo: string;
  entra: boolean;
  monto: string;
}

/** Lo que entró y salió del turno, sumado por origen. Vacío si el arqueo es ciego para quien mira. */
export function filasDelResumen(resumen: ResumenDelTurno | null): FilaDelResumen[] {
  const porOrigen = new Map<string, number>();
  for (const partida of resumen?.partidas ?? []) {
    porOrigen.set(partida.origen, (porOrigen.get(partida.origen) ?? 0) + (aCentavos(partida.monto) ?? 0));
  }
  return [...porOrigen].map(([origen, centavos]) => ({
    origen,
    titulo: ETIQUETA_DE_ORIGEN[origen] ?? origen,
    entra: ENTRAN.has(origen),
    monto: centavosATexto(centavos),
  }));
}

/** El último turno cerrado de una caja: el único que se puede reabrir (el servidor lo vuelve a revisar). */
export function ultimoTurnoCerrado(turnos: readonly Turno[]): Turno | null {
  const cerrados = turnos.filter((turno) => turno.estado === 'cerrado');
  return cerrados.reduce<Turno | null>(
    (ultimo, turno) => (ultimo === null || (turno.cerradoEn ?? '') > (ultimo.cerradoEn ?? '') ? turno : ultimo),
    null,
  );
}

/** El arqueo de cierre vigente del turno, si ya se hizo: solo falta cerrar. */
export const arqueoDeCierreVigente = (arqueos: readonly Arqueo[]): Arqueo | null =>
  arqueos.find((arqueo) => arqueo.clase === 'de_cierre' && arqueo.estado === 'vigente') ?? null;

/** Las cajas que se pueden usar, por nombre; la «venta directa» no tiene turnos y no se ofrece. */
export const cajasConTurnos = (cajas: readonly Caja[]): Caja[] =>
  cajas
    .filter((caja) => caja.activa && caja.clase !== 'directa')
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
