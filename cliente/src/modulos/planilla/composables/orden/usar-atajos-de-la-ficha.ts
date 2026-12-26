import type { Informe } from '../../servicios/informes.api';
import type { TipoDeResolucion } from '../../servicios/embargos.tipos';
import { preguntaDeAcuse, preguntaDeAnularInforme } from './preguntas-de-la-orden';
import type { usarFichaDeOrden } from './usar-ficha-de-orden';

/** Lo que los botones de la ficha abren: cada uno llega a su ventana ya con lo que se sabe. */
export function usarAtajosDeLaFicha(ficha: ReturnType<typeof usarFichaDeOrden>) {
  const { orden, resoluciones, informes, motivo } = ficha;

  async function registrarResolucion(tipo: TipoDeResolucion | null): Promise<void> {
    if (!orden.value) return;
    await resoluciones.abrir(orden.value);
    resoluciones.registro.empezar(tipo);
  }

  return {
    registrarResolucion,
    administrarResoluciones: () => orden.value && resoluciones.abrir(orden.value),
    anotarInforme: () => orden.value && informes.nuevo.abrir(orden.value.id),
    anotarAcuse: ({ id }: Informe) => motivo.preguntar(preguntaDeAcuse((texto) => informes.anotarAcuse(id, texto))),
    anularInforme: ({ id }: Informe) =>
      motivo.preguntar(preguntaDeAnularInforme((texto) => informes.anular(id, texto))),
  };
}
