import { reactive, watchEffect } from 'vue';

/** Recuerda los nombres que ya se han visto: al cambiar de fechas, la receta elegida puede no venir. */
export function usarNombresDeRecetas(recetas: () => readonly { id: string; nombre: string }[]) {
  const vistos = reactive(new Map<string, string>());
  watchEffect(() => recetas().forEach(({ id, nombre }) => vistos.set(id, nombre)));
  return (id: string): string => vistos.get(id) ?? 'La receta elegida';
}
