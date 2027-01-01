import { rangoDeMeses, sumarMeses } from '../presupuestos/meses';
import type { Presupuesto } from '../../servicios/presupuestos.api';

const cubre = ({ mesInicial, meses }: Presupuesto, mes: string) =>
  mes >= mesInicial && mes < sumarMeses(mesInicial, meses);

/** El que más probablemente se quiere ver: el principal de hoy; si no, uno en uso de hoy; si no, el que haya. */
export function presupuestoPorOmision(lista: readonly Presupuesto[], mesDeHoy: string): string | null {
  const preferencias: ((p: Presupuesto) => boolean)[] = [
    (p) => p.esPrincipal && cubre(p, mesDeHoy),
    (p) => p.estado === 'aprobado' && cubre(p, mesDeHoy),
    (p) => p.esPrincipal,
    (p) => p.estado === 'aprobado',
    () => true,
  ];
  for (const preferencia of preferencias) {
    const elegido = lista.find(preferencia);
    if (elegido) return elegido.id;
  }
  return null;
}

export const opcionesDePresupuesto = (lista: readonly Presupuesto[]) =>
  lista
    .map((p) => {
      const borrador = p.estado === 'borrador' ? ' (borrador)' : '';
      return { valor: p.id, texto: `${p.nombre} · ${rangoDeMeses(p.mesInicial, p.meses)}${borrador}` };
    })
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
