import type { Novedad } from '../../servicios/novedades.api';
import { aCentavos, deCentavos } from './centavos-de-captura';
import type { ExtrasDelDia } from './novedades-de-captura';

/** Las horas extra y las unidades ya registradas (vigentes) por persona, sumadas. */
export function extrasYaRegistrados(novedades: Novedad[]): Record<string, ExtrasDelDia> {
  const sumas: Record<string, { horas: number; unidades: number }> = {};
  for (const novedad of novedades) {
    if (novedad.estado !== 'vigente' || (novedad.clase !== 'horas' && novedad.clase !== 'unidades')) continue;
    const suma = (sumas[novedad.trabajadorId] ??= { horas: 0, unidades: 0 });
    suma[novedad.clase] += aCentavos(novedad.cantidad);
  }
  return Object.fromEntries(
    Object.entries(sumas).map(([id, s]) => [
      id,
      { horas: s.horas ? deCentavos(s.horas) : '', unidades: s.unidades ? deCentavos(s.unidades) : '' },
    ]),
  );
}

/** «2 horas extra y 3 unidades», o vacío si no hay nada anotado. */
export function textoDeExtrasRegistrados(extras: ExtrasDelDia | undefined): string {
  if (!extras) return '';
  const partes = [
    extras.horas && `${extras.horas} ${extras.horas === '1' ? 'hora extra' : 'horas extra'}`,
    extras.unidades && `${extras.unidades} ${extras.unidades === '1' ? 'unidad' : 'unidades'}`,
  ].filter(Boolean);
  return partes.join(' y ');
}
