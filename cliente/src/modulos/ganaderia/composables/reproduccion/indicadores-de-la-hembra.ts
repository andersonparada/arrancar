import { formatearTexto } from '@/modulos/core/utilidades/formato';
import type { IndicadoresDeLaHembra } from '../../servicios/reproduccion.api';

/** «1 día», «3 días»; sin dato, una raya. */
function conUnidad(valor: number | null, uno = '', varios = ''): string {
  if (valor === null) return '—';
  return `${formatearTexto(valor)} ${valor === 1 ? uno : varios}`.trim();
}

/** Los indicadores de la ficha, cada uno con su unidad en singular o plural. */
export function indicadoresDeLaHembra(i: IndicadoresDeLaHembra): { texto: string; valor: string }[] {
  return [
    { texto: 'Días abiertos', valor: conUnidad(i.diasAbiertos, 'día', 'días') },
    { texto: 'Entre partos', valor: conUnidad(i.intervaloEntrePartosDias, 'día', 'días') },
    { texto: 'Servicios por concepción', valor: conUnidad(i.serviciosPorConcepcion) },
    { texto: 'Edad al primer parto', valor: conUnidad(i.edadAlPrimerPartoMeses, 'mes', 'meses') },
    { texto: 'Lactancia', valor: conUnidad(i.duracionDeLaLactanciaDias, 'día', 'días') },
  ];
}
